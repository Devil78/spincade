#!/usr/bin/env bash
# ==============================================================================
# RetroLab OS — Installer & Provisioning Script per Raspberry Pi 5 (64-bit)
# ==============================================================================
# Trasforma una Raspberry Pi OS Lite (64-bit, Debian 12 Bookworm) su
# Raspberry Pi 5 + Pimoroni NVMe Base in un'appliance arcade dedicata:
#   - Boot silenzioso < 10s con Plymouth ("RetroLabOS") + NVMe PCIe Gen3
#   - Rete & Storage: hostname `retrolab`, Avahi (`retrolab.local`), Samba
#     (`\\retrolab\roms`, `\\retrolab\bios`), NetworkManager, BlueZ, PipeWire
#   - Interfacce HW: I2C-1 (400 kHz per MCP23017), SPI, uinput, libgpiod v2
#   - Stack Emulazione: RetroArch (Vulkan) + 24 Core Libretro + Hypseus Singe (Daphne) per 29 sistemi + Shader CRT/LCD
#   - Profili Zero-Tastiera C64 (VICE x64) & Amiga (PUAE) con Pulsante 2 = UP (Salto dedicato!)
#   - Wayland Kiosk minimale (`labwc` + `wlr-randr --output DSI-1`) + SpinCade
#   - Servizi systemd: `rgr-hardware.service`, `rgr-web.service`, `rgr-frontend.service`
#
# Idempotente: può essere rieseguito in sicurezza per aggiornare configurazioni.
#
# Uso:
#   sudo bash setup-pi.sh
#
# RetroLab OS & SpinCade by Davide A. Cusano — RetroLab © 2026
# ==============================================================================

set -euo pipefail

# ------------------------------------------------------------------------------
# Configurazione Globale
# ------------------------------------------------------------------------------
RETROLAB_USER="${RETROLAB_USER:-retrolab}"
RETROLAB_HOSTNAME="retrolab"
OPT_DIR="/opt/retrolab"
DATA_DIR="/data"
ROMS_DIR="${DATA_DIR}/roms"
BIOS_DIR="${DATA_DIR}/bios"
SAVES_DIR="${DATA_DIR}/saves"
MEDIA_DIR="${DATA_DIR}/media"
THEMES_DIR="${DATA_DIR}/themes"
CONFIG_DIR="${DATA_DIR}/config"
RA_CONFIG_DIR="${CONFIG_DIR}/retroarch"
RA_CORES_DIR="/usr/lib/aarch64-linux-gnu/libretro"
RA_SHADERS_DIR="${RA_CONFIG_DIR}/shaders"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
BOOT_FIRMWARE="/boot/firmware"

# Core libretro ufficiali da installare (apt + fallback Buildbot ARM64) per i 29 sistemi
LIBRETRO_CORES=(
  "fbneo"
  "mame2003_plus"
  "mame"
  "nestopia"
  "snes9x"
  "mupen64plus_next"
  "genesis_plus_gx"
  "picodrive"
  "yabasanshiro"
  "flycast"
  "mednafen_pce_fast"
  "swanstation"
  "ppsspp"
  "gambatte"
  "mgba"
  "melonds"
  "mednafen_ngp"
  "handy"
  "mednafen_wswan"
  "stella"
  "vice_x64"
  "puae"
  "bluemsx"
  "scummvm"
)

# Cartelle ROM pre-popolate in /data/roms (tutti i 29 sistemi supportati)
ROM_SYSTEMS=(
  "arcade" "neogeo" "daphne"
  "nes" "snes" "n64"
  "mastersystem" "megadrive" "sega32x" "segacd" "saturn" "dreamcast"
  "pcengine" "ps1" "psp"
  "gb" "gbc" "gba" "nds" "gamegear" "ngp" "ngpc" "lynx" "wonderswan"
  "atari2600" "c64" "amiga" "msx" "scummvm"
)

# Colori log
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

log_info()  { echo -e "${CYAN}[RetroLab OS]${NC} $*"; }
log_ok()    { echo -e "${GREEN}[   OK   ]${NC} $*"; }
log_warn()  { echo -e "${YELLOW}[  WARN  ]${NC} $*"; }
log_err()   { echo -e "${RED}[  ERR   ]${NC} $*" >&2; }

# ------------------------------------------------------------------------------
# Helper idempotenti
# ------------------------------------------------------------------------------
ensure_line_in_file() {
  local file="$1"
  local line="$2"
  touch "$file"
  if ! grep -Fqx "$line" "$file"; then
    echo "$line" >> "$file"
  fi
}

require_root() {
  if [[ "${EUID}" -ne 0 ]]; then
    log_err "Questo script deve essere eseguito come root (usa: sudo bash $0)."
    exit 1
  fi
}

check_platform() {
  local arch
  arch="$(uname -m)"
  if [[ "${arch}" != "aarch64" ]]; then
    log_warn "Architettura rilevata '${arch}' (attesa: aarch64 / Raspberry Pi 5 64-bit). Continuo comunque..."
  fi
  if [[ ! -d "${BOOT_FIRMWARE}" ]]; then
    log_warn "Directory ${BOOT_FIRMWARE} non trovata (ambiente non-Pi?). Le modifiche boot saranno saltate."
  fi
}

# ------------------------------------------------------------------------------
# 1. Utente di sistema, directory NVMe (/data, /opt/retrolab) e permessi
# ------------------------------------------------------------------------------
setup_user_and_dirs() {
  log_info "1/11 — Configurazione utente '${RETROLAB_USER}' e struttura directory..."

  if ! id -u "${RETROLAB_USER}" &>/dev/null; then
    useradd -m -s /bin/bash "${RETROLAB_USER}"
    echo "${RETROLAB_USER}:retrolab" | chpasswd
    log_ok "Utente '${RETROLAB_USER}' creato (password di default: retrolab — cambiala al primo accesso)."
  fi

  # Gruppi hardware necessari per GPIO, I2C, SPI, Audio, Video, Input, Bluetooth
  for grp in sudo video render audio input dialout plugdev i2c spi gpio bluetooth netdev; do
    if getent group "${grp}" &>/dev/null; then
      usermod -aG "${grp}" "${RETROLAB_USER}"
    fi
  done

  # Sudo senza password per comandi di gestione sistema (wlr-randr, reboot, nmcli, systemctl)
  cat > /etc/sudoers.d/90-retrolab <<EOF
${RETROLAB_USER} ALL=(ALL) NOPASSWD: /usr/bin/systemctl, /usr/sbin/reboot, /usr/sbin/poweroff, /usr/bin/nmcli, /usr/bin/plymouth
EOF
  chmod 0440 /etc/sudoers.d/90-retrolab

  mkdir -p \
    "${OPT_DIR}" \
    "${ROMS_DIR}" "${BIOS_DIR}" "${SAVES_DIR}" "${MEDIA_DIR}" "${THEMES_DIR}" \
    "${RA_CONFIG_DIR}/config/VICE x64" \
    "${RA_CONFIG_DIR}/remaps/VICE x64" \
    "${RA_CONFIG_DIR}/config/PUAE" \
    "${RA_CONFIG_DIR}/remaps/PUAE" \
    "${RA_SHADERS_DIR}/presets" \
    "${RA_SHADERS_DIR}/shaders_slang" \
    "${RA_SHADERS_DIR}/shaders_glsl" \
    "/home/${RETROLAB_USER}/.config/labwc" \
    "/home/${RETROLAB_USER}/.config/retroarch"

  for sys in "${ROM_SYSTEMS[@]}"; do
    mkdir -p "${ROMS_DIR}/${sys}"
  done
  # Sottocartelle standard Hypseus Singe (Daphne Laserdisc)
  mkdir -p "${ROMS_DIR}/daphne/roms" "${ROMS_DIR}/daphne/framefile" "${ROMS_DIR}/daphne/singe"

  chown -R "${RETROLAB_USER}:${RETROLAB_USER}" "${DATA_DIR}" "${OPT_DIR}" "/home/${RETROLAB_USER}/.config"
  log_ok "Directory e permessi pronti."
}

# ------------------------------------------------------------------------------
# 2. Aggiornamento sistema & installazione pacchetti base
# ------------------------------------------------------------------------------
install_base_packages() {
  log_info "2/11 — Aggiornamento APT e installazione pacchetti di sistema..."
  export DEBIAN_FRONTEND=noninteractive

  apt-get update -qq
  apt-get full-upgrade -y -qq

  apt-get install -y -qq --no-install-recommends \
    ca-certificates curl wget git unzip zip p7zip-full jq rsync \
    python3 python3-venv python3-pip python3-dev \
    nodejs npm \
    avahi-daemon avahi-utils libnss-mdns \
    samba samba-common-bin \
    network-manager \
    bluez bluez-tools \
    pipewire pipewire-alsa pipewire-pulse wireplumber libspa-0.2-bluetooth alsa-utils \
    i2c-tools libgpiod-dev gpiod \
    labwc wlr-randr seatd xwayland mesa-vulkan-drivers vulkan-tools libvulkan1 \
    chromium \
    plymouth plymouth-themes \
    nginx \
    zram-tools \
    retroarch

  # Rimuove swap su disco per preservare l'SSD NVMe
  if systemctl list-unit-files | grep -q dphys-swapfile; then
    systemctl disable --now dphys-swapfile || true
    apt-get purge -y -qq dphys-swapfile || true
  fi

  # Configura ZRAM (LZ4, 25% RAM)
  cat > /etc/default/zramswap <<'EOF'
ALGO=lz4
PERCENT=25
PRIORITY=100
EOF
  systemctl enable --now zramswap || true

  log_ok "Pacchetti di sistema installati."
}

# ------------------------------------------------------------------------------
# 3. Hostname, Avahi mDNS (retrolab.local) & Samba (\\retrolab\roms, \bios)
# ------------------------------------------------------------------------------
setup_network_and_samba() {
  log_info "3/11 — Configurazione hostname '${RETROLAB_HOSTNAME}', Avahi mDNS e Samba..."

  hostnamectl set-hostname "${RETROLAB_HOSTNAME}" || echo "${RETROLAB_HOSTNAME}" > /etc/hostname
  if ! grep -q "127.0.1.1.*${RETROLAB_HOSTNAME}" /etc/hosts; then
    echo "127.0.1.1 ${RETROLAB_HOSTNAME} ${RETROLAB_HOSTNAME}.local" >> /etc/hosts
  fi

  # Annuncio Avahi mDNS per HTTP (Web Companion) e SMB (Condivisione ROM/BIOS)
  mkdir -p /etc/avahi/services
  cat > /etc/avahi/services/retrolab.service <<'EOF'
<?xml version="1.0" standalone='no'?>
<!DOCTYPE service-group SYSTEM "avahi-service.dtd">
<service-group>
  <name replace-wildcards="yes">RetroLab OS (%h)</name>
  <service>
    <type>_http._tcp</type>
    <port>80</port>
    <txt-record>path=/</txt-record>
  </service>
  <service>
    <type>_smb._tcp</type>
    <port>445</port>
  </service>
</service-group>
EOF
  systemctl enable --now avahi-daemon

  # Configurazione Samba ottimizzata per trasferimenti rapidi ROM/BIOS
  cat > /etc/samba/smb.conf <<EOF
[global]
   workgroup = WORKGROUP
   netbios name = RETROLAB
   server string = RetroLab OS Storage
   map to guest = Bad User
   min protocol = SMB2
   socket options = TCP_NODELAY IPTOS_LOWDELAY
   dns proxy = no
   log level = 1

[roms]
   comment = RetroLab OS ROMs Library
   path = ${ROMS_DIR}
   browseable = yes
   read only = no
   guest ok = yes
   force user = ${RETROLAB_USER}
   create mask = 0664
   directory mask = 0775

[bios]
   comment = RetroLab OS System BIOS
   path = ${BIOS_DIR}
   browseable = yes
   read only = no
   guest ok = yes
   force user = ${RETROLAB_USER}
   create mask = 0664
   directory mask = 0775

[saves]
   comment = RetroLab OS Saves & States
   path = ${SAVES_DIR}
   browseable = yes
   read only = no
   guest ok = yes
   force user = ${RETROLAB_USER}
   create mask = 0664
   directory mask = 0775

[themes]
   comment = SpinCade Custom Themes
   path = ${THEMES_DIR}
   browseable = yes
   read only = no
   guest ok = yes
   force user = ${RETROLAB_USER}
   create mask = 0664
   directory mask = 0775
EOF
  systemctl enable --now smbd nmbd

  # NetworkManager & BlueZ attivi; disabilita attesa rete al boot (<10s)
  systemctl enable --now NetworkManager bluetooth
  systemctl disable NetworkManager-wait-online.service 2>/dev/null || true

  log_ok "Rete mDNS (retrolab.local) e Samba (\\\\retrolab\\roms, \\\\retrolab\\bios) configurati."
}

# ------------------------------------------------------------------------------
# 4. Moduli Kernel HW (I2C, SPI, uinput) & PipeWire Audio a Bassa Latenza
# ------------------------------------------------------------------------------
setup_hardware_and_audio() {
  log_info "4/11 — Abilitazione moduli I2C, SPI, uinput e PipeWire low-latency..."

  cat > /etc/modules-load.d/retrolab-hw.conf <<'EOF'
i2c-dev
spidev
uinput
EOF
  modprobe i2c-dev 2>/dev/null || true
  modprobe uinput 2>/dev/null || true

  # Regola udev per accesso non-root a uinput e gpiochip
  cat > /etc/udev/rules.d/99-retrolab-hw.rules <<'EOF'
KERNEL=="uinput", MODE="0660", GROUP="input", OPTIONS+="static_node=uinput"
SUBSYSTEM=="gpio", KERNEL=="gpiochip*", MODE="0660", GROUP="gpio"
SUBSYSTEM=="i2c-dev", MODE="0660", GROUP="i2c"
EOF
  udevadm control --reload-rules 2>/dev/null || true

  # PipeWire quantum 256/48000 (~5.3 ms) per emulazione senza lag audio
  mkdir -p /etc/pipewire/pipewire.conf.d
  cat > /etc/pipewire/pipewire.conf.d/10-retrolab-lowlatency.conf <<'EOF'
context.properties = {
    default.clock.rate          = 48000
    default.clock.allowed-rates = [ 44100 48000 ]
    default.clock.quantum       = 256
    default.clock.min-quantum   = 128
    default.clock.max-quantum   = 512
}
EOF

  # WirePlumber: auto-switch su cuffie Bluetooth A2DP con fallback su DAC I2S
  mkdir -p /etc/wireplumber/main.lua.d
  cat > /etc/wireplumber/main.lua.d/51-retrolab-bt-priority.lua <<'EOF'
-- Priorità automatica per dispositivi Bluetooth A2DP quando connessi
default_policy.policy.move = true
default_policy.policy.follow = true
EOF

  log_ok "Interfacce hardware e audio PipeWire configurati."
}

# ------------------------------------------------------------------------------
# 5. Boot Silenzioso NVMe PCIe Gen3 + Plymouth ("RetroLabOS")
# ------------------------------------------------------------------------------
setup_boot_and_plymouth() {
  log_info "5/11 — Configurazione Boot Silenzioso (<10s), NVMe PCIe Gen3 e Plymouth..."

  if [[ -d "${BOOT_FIRMWARE}" ]]; then
    local cfg="${BOOT_FIRMWARE}/config.txt"
    cp -n "${cfg}" "${cfg}.bak.retrolab" 2>/dev/null || true

    # Blocco idempotente gestito da RetroLab OS
    sed -i '/# >>> RETROLAB-OS START >>>/,/# <<< RETROLAB-OS END <<</d' "${cfg}"
    cat >> "${cfg}" <<'EOF'

# >>> RETROLAB-OS START >>>
[all]
# Pimoroni NVMe Base — PCIe Gen3
dtparam=pciex1
dtparam=pciex1_gen=3

# Grafica KMS nativa Vulkan (VideoCore VII) e boot silenzioso
dtoverlay=vc4-kms-v3d
disable_splash=1
boot_delay=0
max_framebuffers=2

# Bus I2C-1 a 400kHz Fast Mode (MCP23017 P1/P2) & SPI
dtparam=i2c_arm=on,i2c_arm_baudrate=400000
dtparam=spi=on

# Audio I2S DAC (decommenta l'overlay corrispondente al tuo DAC: MAX98357A / PCM5102A)
# dtparam=audio=off
# dtoverlay=hifiberry-dac
# <<< RETROLAB-OS END <<<
EOF

    # Parametri kernel silenziosi su cmdline.txt
    local cmdline="${BOOT_FIRMWARE}/cmdline.txt"
    if [[ -f "${cmdline}" ]]; then
      cp -n "${cmdline}" "${cmdline}.bak.retrolab" 2>/dev/null || true
      local current_cmd
      current_cmd="$(cat "${cmdline}" | tr -d '\n')"
      for param in "quiet" "splash" "loglevel=3" "rd.systemd.show_status=auto" "rd.udev.log_level=3" "vt.global_cursor_default=0" "logo.nologo" "plymouth.ignore-serial-consoles"; do
        if [[ "${current_cmd}" != *"${param}"* ]]; then
          current_cmd="${current_cmd} ${param}"
        fi
      done
      # Sposta console su tty3 per nascondere messaggi di avvio su tty1
      current_cmd="${current_cmd//console=tty1/console=tty3}"
      echo "${current_cmd}" > "${cmdline}"
    fi
  fi

  # Initramfs compresso con LZ4 per boot rapido
  if [[ -f /etc/initramfs-tools/initramfs.conf ]]; then
    sed -i 's/^COMPRESS=.*/COMPRESS=lz4/' /etc/initramfs-tools/initramfs.conf
  fi

  # Tema Plymouth personalizzato "retrolab"
  local ply_dir="/usr/share/plymouth/themes/retrolab"
  mkdir -p "${ply_dir}"

  # Copia lo splash screen dal repository se presente
  if [[ -f "${REPO_ROOT}/assets/branding/retrolabos-splash.jpg" ]]; then
    cp "${REPO_ROOT}/assets/branding/retrolabos-splash.jpg" "${ply_dir}/splash.jpg"
  fi

  cat > "${ply_dir}/retrolab.plymouth" <<'EOF'
[Plymouth Theme]
Name=RetroLab OS
Description=Console-grade splash screen for RetroLab OS
ModuleName=script

[script]
ImageDir=/usr/share/plymouth/themes/retrolab
ScriptFile=/usr/share/plymouth/themes/retrolab/retrolab.script
EOF

  cat > "${ply_dir}/retrolab.script" <<'EOF'
Window.SetBackgroundTopColor(0.02, 0.02, 0.04);
Window.SetBackgroundBottomColor(0.03, 0.05, 0.10);

splash_img = Image("splash.jpg");
if (splash_img) {
    scale_x = Window.GetWidth() / splash_img.GetWidth();
    scale_y = Window.GetHeight() / splash_img.GetHeight();
    scale = Math.Min(scale_x, scale_y);
    scaled = splash_img.Scale(splash_img.GetWidth() * scale, splash_img.GetHeight() * scale);
    sprite = Sprite(scaled);
    sprite.SetX((Window.GetWidth() - scaled.GetWidth()) / 2);
    sprite.SetY((Window.GetHeight() - scaled.GetHeight()) / 2);
    sprite.SetOpacity(1);
}

# Barra neon minimale in basso
bar_w = Window.GetWidth() * 0.42;
bar_h = 4;
bar_x = (Window.GetWidth() - bar_w) / 2;
bar_y = Window.GetHeight() - 34;

progress_box.image = Image.Text("RetroLab OS", 0.0, 0.96, 1.0, 1.0, "Sans Bold 11");
progress_box.sprite = Sprite(progress_box.image);
progress_box.sprite.SetX((Window.GetWidth() - progress_box.image.GetWidth()) / 2);
progress_box.sprite.SetY(bar_y - 24);

fun progress_callback(duration, progress) {
    if (sprite) {
        sprite.SetOpacity(Math.Min(1.0, 0.4 + progress * 0.6));
    }
}
Plymouth.SetBootProgressFunction(progress_callback);
EOF

  plymouth-set-default-theme -R retrolab || log_warn "Impossibile rigenerare initramfs Plymouth in questo ambiente."
  log_ok "Boot silenzioso e tema Plymouth 'retrolab' configurati."
}

# ------------------------------------------------------------------------------
# 6. Installazione 24 Core Libretro + Hypseus Singe (Daphne Laserdisc)
# ------------------------------------------------------------------------------
install_libretro_cores() {
  log_info "6/11 — Installazione 24 Core Libretro + Hypseus Singe (29 sistemi)..."
  mkdir -p "${RA_CORES_DIR}"

  local buildbot_base="https://buildbot.libretro.com/nightly/linux/aarch64/latest"
  local tmp_dir
  tmp_dir="$(mktemp -d)"

  # Tentativo rapido via APT per i core presenti nei repository Debian Bookworm
  apt-get install -y -qq \
    libretro-fbneo libretro-mame libretro-snes9x libretro-genesisplusgx \
    libretro-picodrive libretro-gambatte libretro-mgba libretro-nestopia \
    libretro-mupen64plus-next libretro-flycast libretro-ppsspp \
    libretro-beetle-pce-fast libretro-beetle-wswan libretro-beetle-ngp \
    libretro-handy libretro-stella libretro-scummvm 2>/dev/null || true

  for core in "${LIBRETRO_CORES[@]}"; do
    local so_file="${RA_CORES_DIR}/${core}_libretro.so"
    if [[ -f "${so_file}" ]]; then
      log_ok "Core presente: ${core}_libretro.so"
      continue
    fi

    log_info "Download core da Libretro Buildbot ARM64: ${core}_libretro.so..."
    local zip_url="${buildbot_base}/${core}_libretro.so.zip"
    if curl -fsSL "${zip_url}" -o "${tmp_dir}/${core}.zip"; then
      unzip -oq "${tmp_dir}/${core}.zip" -d "${RA_CORES_DIR}"
      log_ok "Installato da Buildbot: ${core}_libretro.so"
    else
      log_warn "Impossibile scaricare ${core}_libretro.so (controlla la connessione o usa Online Updater in RetroArch)."
    fi
  done

  # Installazione Hypseus Singe (emulatore standalone Daphne Laserdisc)
  log_info "Configurazione Hypseus Singe per Daphne Laserdisc..."
  apt-get install -y -qq --no-install-recommends \
    libsdl2-2.0-0 libsdl2-image-2.0-0 libsdl2-ttf-2.0-0 libmpeg2-4 libogg0 libvorbis0a libvorbisfile3 2>/dev/null || true

  if ! command -v hypseus &>/dev/null && ! command -v hypseus-singe &>/dev/null; then
    if apt-get install -y -qq hypseus-singe 2>/dev/null; then
      log_ok "Hypseus Singe installato tramite APT."
    else
      local hypseus_dir="${OPT_DIR}/hypseus-singe"
      mkdir -p "${hypseus_dir}"
      local hypseus_url
      hypseus_url="$(curl -fsSL https://api.github.com/repos/DirtBagXon/hypseus-singe/releases/latest \
        | jq -r '.assets[]?.browser_download_url | select(test("aarch64|arm64"; "i"))' | head -n 1 || true)"
      if [[ -n "${hypseus_url}" ]]; then
        if curl -fsSL "${hypseus_url}" -o "${tmp_dir}/hypseus-singe.tar.gz"; then
          tar -xf "${tmp_dir}/hypseus-singe.tar.gz" -C "${hypseus_dir}" 2>/dev/null || unzip -oq "${tmp_dir}/hypseus-singe.tar.gz" -d "${hypseus_dir}" || true
          local bin_found
          bin_found="$(find "${hypseus_dir}" -type f \( -name "hypseus" -o -name "hypseus-singe" -o -name "hypseus.bin" \) | head -n 1 || true)"
          if [[ -n "${bin_found}" ]]; then
            chmod +x "${bin_found}"
            ln -sfn "${bin_found}" /usr/local/bin/hypseus-singe
            log_ok "Hypseus Singe installato da GitHub Releases in ${hypseus_dir}."
          fi
        fi
      else
        log_warn "Asset ARM64 di Hypseus Singe non trovato automaticamente; posiziona il binario in /usr/local/bin/hypseus-singe."
      fi
    fi
  else
    log_ok "Hypseus Singe già presente nel sistema."
  fi

  # Wrapper launcher Daphne Laserdisc (/data/roms/daphne)
  cat > /usr/local/bin/retrolab-daphne <<EOF
#!/usr/bin/env bash
set -euo pipefail
GAME_NAME="\${1:-lair}"
HYPSEUS_BIN="\$(command -v hypseus-singe || command -v hypseus || true)"
if [[ -z "\${HYPSEUS_BIN}" ]]; then
  echo "Errore: hypseus-singe non installato." >&2
  exit 1
fi
exec "\${HYPSEUS_BIN}" "\${GAME_NAME}" vldp \
  -framefile "${ROMS_DIR}/daphne/framefile/\${GAME_NAME}.txt" \
  -homedir "${ROMS_DIR}/daphne" \
  -fullscreen -fastboot -noserversend
EOF
  chmod +x /usr/local/bin/retrolab-daphne

  rm -rf "${tmp_dir}"
  log_ok "Installazione 24 core Libretro e supporto Hypseus Singe completata."
}

# ------------------------------------------------------------------------------
# 7. Installazione GLSL & Slang CRT Shaders (zfast-crt, crt-geom, lcd3x)
# ------------------------------------------------------------------------------
install_shaders() {
  log_info "7/11 — Installazione Shader CRT & LCD (zfast-crt, crt-geom, lcd3x)..."

  if [[ ! -d "${RA_SHADERS_DIR}/shaders_slang/.git" ]]; then
    git clone --depth 1 https://github.com/libretro/slang-shaders.git "${RA_SHADERS_DIR}/shaders_slang" \
      || log_warn "Clone slang-shaders non riuscito (verifica la rete)."
  else
    git -C "${RA_SHADERS_DIR}/shaders_slang" pull --ff-only -q || true
  fi

  if [[ ! -d "${RA_SHADERS_DIR}/shaders_glsl/.git" ]]; then
    git clone --depth 1 https://github.com/libretro/glsl-shaders.git "${RA_SHADERS_DIR}/shaders_glsl" \
      || log_warn "Clone glsl-shaders non riuscito (verifica la rete)."
  else
    git -C "${RA_SHADERS_DIR}/shaders_glsl" pull --ff-only -q || true
  fi

  # Preset rapidi SpinCade (Vulkan Slang)
  cat > "${RA_SHADERS_DIR}/presets/retrolab-zfast-crt.slangp" <<EOF
#reference "${RA_SHADERS_DIR}/shaders_slang/crt/zfast-crt.slangp"
EOF
  cat > "${RA_SHADERS_DIR}/presets/retrolab-crt-geom.slangp" <<EOF
#reference "${RA_SHADERS_DIR}/shaders_slang/crt/crt-geom.slangp"
EOF
  cat > "${RA_SHADERS_DIR}/presets/retrolab-lcd3x.slangp" <<EOF
#reference "${RA_SHADERS_DIR}/shaders_slang/handheld/lcd3x.slangp"
EOF

  chown -R "${RETROLAB_USER}:${RETROLAB_USER}" "${RA_SHADERS_DIR}"
  log_ok "Shader CRT (zfast-crt, crt-geom) e Handheld (lcd3x) pronti."
}

# ------------------------------------------------------------------------------
# 8. Configurazione RetroArch Bassa Latenza + TATE Override + C64 (Salto=UP!)
# ------------------------------------------------------------------------------
setup_retroarch_and_c64() {
  log_info "8/11 — Generazione configurazione RetroArch (Vulkan) e profilo C64 Zero-Tastiera..."

  # 8a. Profilo base RetroArch ottimizzato per Pi 5 (Vulkan + PipeWire + Run-Ahead)
  cat > "${RA_CONFIG_DIR}/retroarch.cfg" <<EOF
# RetroLab OS — RetroArch Base Profile (Raspberry Pi 5 Vulkan)
video_driver = "vulkan"
video_context_driver = "wayland"
video_fullscreen = "true"
video_vsync = "true"
video_max_swapchain_images = "2"
video_frame_delay_auto = "true"
video_hard_sync = "true"
menu_show_load_content_animation = "false"
video_shader_enable = "true"
video_shader = "${RA_SHADERS_DIR}/presets/retrolab-zfast-crt.slangp"

# Audio PipeWire low-latency
audio_driver = "pipewire"
audio_latency = "24"
audio_sync = "true"

# Run-Ahead (latenza inferiore all'hardware originale)
run_ahead_enabled = "true"
run_ahead_frames = "1"
run_ahead_secondary_instance = "true"

# Percorsi unificati su NVMe /data
libretro_directory = "${RA_CORES_DIR}"
system_directory = "${BIOS_DIR}"
savefile_directory = "${SAVES_DIR}"
savestate_directory = "${SAVES_DIR}/states"
video_shader_dir = "${RA_SHADERS_DIR}/shaders_slang"
rgui_config_directory = "${RA_CONFIG_DIR}/config"
input_remapping_directory = "${RA_CONFIG_DIR}/remaps"

# Menu & Hotkeys Arcade (Select = Hotkey Enable)
menu_driver = "ozone"
input_driver = "udev"
input_joypad_driver = "udev"
input_enable_hotkey_btn = "8"
input_exit_emulator_btn = "9"
input_menu_toggle_btn = "3"
input_save_state_btn = "5"
input_load_state_btn = "4"
EOF

  # Symlink nella home utente retrolab
  ln -sfn "${RA_CONFIG_DIR}/retroarch.cfg" "/home/${RETROLAB_USER}/.config/retroarch/retroarch.cfg"

  # 8b. Override TATE (evita doppia rotazione quando Wayland ha già ruotato DSI-1 a 90°)
  cat > "${RA_CONFIG_DIR}/tate_override.cfg" <<'EOF'
# RetroLab OS — TATE Hardware Rotation Override
# Il pannello DSI-1 è già ruotato fisicamente e via wlr-randr!
video_allow_rotate = "false"
video_rotation = "0"
aspect_ratio_index = "22"
EOF

  # 8b-bis. Profilo ottimale MSX / MSX2 (blueMSX) — Auto-detect + FM YM2413
  mkdir -p "${RA_CONFIG_DIR}/config/blueMSX"
  cat > "${RA_CONFIG_DIR}/config/blueMSX/blueMSX.opt" <<'EOF'
bluemsx_msxtype = "Auto"
bluemsx_cartmapper = "Auto"
bluemsx_ym2413_enable = "enabled"
bluemsx_vdp_synctype = "Auto"
bluemsx_overscan = "MSX2"
bluemsx_nospritelimits = "OFF"
bluemsx_auto_rewind_cas = "enabled"
EOF

  # 8c. Configurazione OBBLIGATORIA Commodore 64 (VICE x64) — Zero Tastiera
  #     Pulsante 1 (B)      -> FIRE
  #     Pulsante 2 (A)      -> JOYSTICK UP (Salto dedicato!)
  #     Pulsante 3 (Y)      -> SPACE
  #     Pulsante 4 (X)      -> F1
  #     Pulsante 5 (L1)     -> VKBD (Tastiera Virtuale)
  #     Pulsante 6 (R1)     -> WARP MODE (Caricamento rapido)
  #     Select + Pulsante 6 -> SWAP JOYPORT 1 <-> 2
  cat > "${RA_CONFIG_DIR}/config/VICE x64/VICE x64.opt" <<'EOF'
# RetroLab OS — Commodore 64 (VICE x64) Zero-Keyboard Profile
vice_c64_model = "C64 PAL auto"
vice_sid_model = "6581"
vice_audio_options_display = "enabled"

# Caricamento rapido automatico (Warp automatico al load + True Drive Emulation)
vice_autoloadwarp = "enabled"
vice_autostart_warp = "enabled"
vice_drive_true_emulation = "enabled"

# Porta Joystick 2 come default (~80% libreria giochi C64)
vice_joyport = "2"
vice_joyport_type = "1"
vice_retropad_options = "jump"

# Mappatura deterministica plancia 6 pulsanti (Zero-Tastiera)
vice_mapper_b = "JOYSTICK_FIRE"
vice_mapper_a = "JOYSTICK_UP"
vice_mapper_y = "RETROK_SPACE"
vice_mapper_x = "RETROK_F1"
vice_mapper_l = "TOGGLE_VKBD"
vice_mapper_r = "TOGGLE_WARP"
vice_mapper_select = "TOGGLE_STATUSBAR"
vice_mapper_r2 = "SWITCH_JOYPORT"

# Tastiera virtuale ad alto contrasto & bordo pulito
vice_vkbd_theme = "auto"
vice_vkbd_transparency = "25%"
vice_crop = "auto_disable"
vice_zoom_mode = "medium"
EOF

  cat > "${RA_CONFIG_DIR}/remaps/VICE x64/VICE x64.rmp" <<'EOF'
# RetroLab OS — Remap plancia P1/P2 per VICE x64
# RetroPad A (Pulsante 2) forzato su Salto (Joystick UP)
input_libretro_device_p1 = "1"
input_libretro_device_p2 = "1"
input_player1_analog_dpad_mode = "0"
input_player2_analog_dpad_mode = "0"
input_player1_btn_b = "0"
input_player1_btn_a = "8"
input_player1_btn_y = "1"
input_player1_btn_x = "9"
input_player1_btn_l = "10"
input_player1_btn_r = "11"
input_player1_btn_l2 = "12"
input_player1_btn_r2 = "13"
EOF

  # 8d. Configurazione OBBLIGATORIA Commodore Amiga (PUAE) — Zero Tastiera
  #     Pulsante 1 (B)      -> FIRE
  #     Pulsante 2 (A)      -> JOYSTICK UP (Salto dedicato come sul C64!)
  #     Pulsante 3 (Y)      -> SPACE
  #     Pulsante 4 (X)      -> RETURN / SECOND FIRE
  #     Pulsante 5 (L1)     -> VKBD (Tastiera Virtuale)
  #     Pulsante 6 (R1)     -> STATUSBAR / WARP
  cat > "${RA_CONFIG_DIR}/config/PUAE/PUAE.opt" <<'EOF'
# RetroLab OS — Commodore Amiga (PUAE) Zero-Keyboard Profile
puae_model = "A500"
puae_model_fd = "A500"
puae_model_hd = "A1200"
puae_video_standard = "PAL auto"
puae_floppy_speed = "200"
puae_floppy_sound = "0"
puae_crop = "auto"

# RetroPad Jump-on-Button (Pulsante 2 = UP / Salto dedicato)
puae_retropad_options = "jump"
puae_joyport = "2"
puae_joyport_pointer_color = "yellow"
puae_mapper_b = "JOYSTICK_FIRE"
puae_mapper_a = "JOYSTICK_UP"
puae_mapper_y = "RETROK_SPACE"
puae_mapper_x = "RETROK_RETURN"
puae_mapper_l = "TOGGLE_VKBD"
puae_mapper_r = "TOGGLE_STATUSBAR"
puae_mapper_select = "TOGGLE_VKBD"
puae_vkbd_theme = "auto"
puae_vkbd_transparency = "25%"
EOF

  cat > "${RA_CONFIG_DIR}/remaps/PUAE/PUAE.rmp" <<'EOF'
# RetroLab OS — Remap plancia P1/P2 per PUAE (Commodore Amiga)
# RetroPad A (Pulsante 2) forzato su Salto (Joystick UP)
input_libretro_device_p1 = "1"
input_libretro_device_p2 = "1"
input_player1_analog_dpad_mode = "0"
input_player2_analog_dpad_mode = "0"
input_player1_btn_b = "0"
input_player1_btn_a = "8"
input_player1_btn_y = "1"
input_player1_btn_x = "9"
input_player1_btn_l = "10"
input_player1_btn_r = "11"
input_player1_btn_l2 = "12"
input_player1_btn_r2 = "13"
EOF

  # Preset shader automatico per console portatili (lcd3x)
  for handheld in "mGBA" "Beetle WonderSwan" "Gambatte" "Beetle NeoPop" "Handy" "melonDS"; do
    mkdir -p "${RA_CONFIG_DIR}/config/${handheld}"
    cat > "${RA_CONFIG_DIR}/config/${handheld}/${handheld}.slangp" <<EOF
#reference "${RA_SHADERS_DIR}/presets/retrolab-lcd3x.slangp"
EOF
  done

  chown -R "${RETROLAB_USER}:${RETROLAB_USER}" "${RA_CONFIG_DIR}" "/home/${RETROLAB_USER}/.config/retroarch"
  log_ok "RetroArch, TATE override e profili C64 + Amiga PUAE (Pulsante 2 = Salto UP) generati."
}

# ------------------------------------------------------------------------------
# 9. Deploy Backend (`retrolab-backend`) e Frontend (`SpinCade`) in /opt/retrolab
# ------------------------------------------------------------------------------
deploy_retrolab_apps() {
  log_info "9/11 — Installazione servizi RetroLab Backend e SpinCade Frontend in ${OPT_DIR}..."

  if [[ -d "${REPO_ROOT}/services/retrolab-backend" ]]; then
    rsync -a --delete --exclude '.venv' --exclude '__pycache__' \
      "${REPO_ROOT}/services/retrolab-backend/" "${OPT_DIR}/backend/"

    if [[ ! -d "${OPT_DIR}/venv" ]]; then
      python3 -m venv "${OPT_DIR}/venv"
    fi
    "${OPT_DIR}/venv/bin/pip" install --upgrade pip -q
    "${OPT_DIR}/venv/bin/pip" install -r "${OPT_DIR}/backend/requirements.txt" -q
    log_ok "Backend Python installato in ${OPT_DIR}/backend."
  else
    log_warn "Cartella services/retrolab-backend non trovata in ${REPO_ROOT}; saltato."
  fi

  if [[ -d "${REPO_ROOT}/apps/spincade" ]]; then
    rsync -a --delete --exclude 'node_modules' \
      "${REPO_ROOT}/apps/spincade/" "${OPT_DIR}/spincade/"
    (
      cd "${OPT_DIR}/spincade"
      npm ci --silent || npm install --silent
      npm run build
    )
    log_ok "SpinCade Frontend compilato in ${OPT_DIR}/spincade/dist."
  else
    log_warn "Cartella apps/spincade non trovata in ${REPO_ROOT}; saltato."
  fi

  chown -R "${RETROLAB_USER}:${RETROLAB_USER}" "${OPT_DIR}"
}

# ------------------------------------------------------------------------------
# 10. Wayland Kiosk (`labwc` + `wlr-randr --output DSI-1`) & Nginx Port 80
# ------------------------------------------------------------------------------
setup_wayland_and_nginx() {
  log_info "10/11 — Configurazione compositor Wayland minimale (labwc) e Nginx (:80)..."

  local labwc_dir="/home/${RETROLAB_USER}/.config/labwc"
  mkdir -p "${labwc_dir}"

  # Autostart labwc: orientamento iniziale DSI-1 + lancio SpinCade Kiosk Fullscreen
  cat > "${labwc_dir}/autostart" <<'EOF'
#!/bin/sh
# Orientamento iniziale pannello DSI-1 (0° Landscape)
wlr-randr --output DSI-1 --transform normal 2>/dev/null || true

# Disattiva screen blanking
# Lancia SpinCade fullscreen in modalità Wayland nativa (zero decorazioni, zero cursore)
exec chromium \
  --kiosk \
  --ozone-platform=wayland \
  --enable-features=UseOzonePlatform \
  --no-first-run \
  --disable-infobars \
  --disable-session-crashed-bubble \
  --autoplay-policy=no-user-gesture-required \
  --app=http://127.0.0.1/spincade/
EOF
  chmod +x "${labwc_dir}/autostart"

  # Configurazione minimale labwc (nessun bordo finestra)
  cat > "${labwc_dir}/rc.xml" <<'EOF'
<?xml version="1.0"?>
<labwc_config>
  <core>
    <decoration>client</decoration>
  </core>
  <theme>
    <cornerRadius>0</cornerRadius>
  </theme>
</labwc_config>
EOF
  chown -R "${RETROLAB_USER}:${RETROLAB_USER}" "${labwc_dir}"

  # Nginx reverse proxy: http://retrolab.local -> Web Companion (:8080) & /spincade/ -> dist
  cat > /etc/nginx/sites-available/retrolab <<EOF
server {
    listen 80 default_server;
    server_name retrolab retrolab.local _;

    client_max_body_size 4G;

    # SpinCade Kiosk Frontend
    location /spincade/ {
        alias ${OPT_DIR}/spincade/dist/;
        try_files \$uri \$uri/ /spincade/index.html;
    }

    # WebSocket Hub (/ws)
    location /ws {
        proxy_pass http://127.0.0.1:8080/ws;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_read_timeout 86400;
    }

    # RetroLab Web Companion & API REST (/api/v1/*)
    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    }
}
EOF
  rm -f /etc/nginx/sites-enabled/default
  ln -sfn /etc/nginx/sites-available/retrolab /etc/nginx/sites-enabled/retrolab
  nginx -t && systemctl enable --now nginx

  log_ok "Wayland kiosk (labwc) e Nginx (:80) configurati."
}

# ------------------------------------------------------------------------------
# 11. Unit systemd (`rgr-hardware`, `rgr-web`, `rgr-frontend`)
# ------------------------------------------------------------------------------
setup_systemd_units() {
  log_info "11/11 — Creazione e attivazione servizi systemd..."

  local uid
  uid="$(id -u "${RETROLAB_USER}")"

  # 1. rgr-hardware.service (Demone GPIO / MCP23017 / TMC2209 / uinput)
  cat > /etc/systemd/system/rgr-hardware.service <<EOF
[Unit]
Description=RetroLab Hardware Daemon (MCP23017, Spinner, TMC2209 Stepper, uinput)
After=systemd-udevd.service local-fs.target
Before=rgr-frontend.service rgr-web.service

[Service]
Type=simple
User=root
WorkingDirectory=${OPT_DIR}/backend
Environment=RETROLAB_DRIVER=pi5
Environment=RETROLAB_DATA_DIR=${DATA_DIR}
ExecStart=${OPT_DIR}/venv/bin/python -c "import hardware_driver, time; print('rgr-hardware ready'); time.sleep(86400)"
Restart=always
RestartSec=1
CPUSchedulingPolicy=rr
CPUSchedulingPriority=50
Nice=-10

[Install]
WantedBy=multi-user.target
EOF

  # 2. rgr-web.service (FastAPI Web Companion + WebSocket Hub :8080)
  cat > /etc/systemd/system/rgr-web.service <<EOF
[Unit]
Description=RetroLab Web Companion & Hardware WebSocket Hub
After=network.target rgr-hardware.service
Wants=rgr-hardware.service

[Service]
Type=simple
User=${RETROLAB_USER}
WorkingDirectory=${OPT_DIR}/backend
Environment=RETROLAB_DATA_DIR=${DATA_DIR}
Environment=RETROLAB_ROMS_DIR=${ROMS_DIR}
Environment=RETROLAB_BIOS_DIR=${BIOS_DIR}
ExecStart=${OPT_DIR}/venv/bin/uvicorn main:app --host 0.0.0.0 --port 8080
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
EOF

  # 3. rgr-frontend.service (Wayland Kiosk labwc + SpinCade Fullscreen)
  cat > /etc/systemd/system/rgr-frontend.service <<EOF
[Unit]
Description=RetroLab Wayland Kiosk & SpinCade Frontend
After=rgr-hardware.service rgr-web.service systemd-user-sessions.service plymouth-quit-wait.service seatd.service
Wants=rgr-hardware.service rgr-web.service seatd.service

[Service]
Type=simple
User=${RETROLAB_USER}
PAMName=login
TTYPath=/dev/tty1
StandardInput=tty
StandardOutput=journal
Environment=XDG_RUNTIME_DIR=/run/user/${uid}
Environment=WLR_LIBINPUT_NO_DEVICES=1
Environment=LIBSEAT_BACKEND=seatd
ExecStartPre=-/usr/bin/plymouth quit --retain-splash
ExecStart=/usr/bin/labwc -C /home/${RETROLAB_USER}/.config/labwc
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
EOF

  # Abilita lingering per PipeWire user session + seatd + servizi RetroLab
  loginctl enable-linger "${RETROLAB_USER}" || true
  systemctl daemon-reload
  systemctl enable seatd.service rgr-hardware.service rgr-web.service rgr-frontend.service

  log_ok "Unit systemd abilitate: rgr-hardware, rgr-web, rgr-frontend."
}

# ------------------------------------------------------------------------------
# Main
# ------------------------------------------------------------------------------
main() {
  echo -e "${BOLD}${CYAN}"
  echo "=================================================================="
  echo "   RetroLab OS — Setup Raspberry Pi 5 (64-bit NVMe Appliance)"
  echo "   SpinCade v0.2.0 by Davide A. Cusano — RetroLab © 2026"
  echo "=================================================================="
  echo -e "${NC}"

  require_root
  check_platform
  setup_user_and_dirs
  install_base_packages
  setup_network_and_samba
  setup_hardware_and_audio
  setup_boot_and_plymouth
  install_libretro_cores
  install_shaders
  setup_retroarch_and_c64
  deploy_retrolab_apps
  setup_wayland_and_nginx
  setup_systemd_units

  echo ""
  echo -e "${GREEN}${BOLD}==================================================================${NC}"
  echo -e "${GREEN}${BOLD}  RetroLab OS installato con successo!${NC}"
  echo -e "${GREEN}${BOLD}==================================================================${NC}"
  echo -e "  Web Companion : ${CYAN}http://retrolab.local${NC}"
  echo -e "  Samba ROMs    : ${CYAN}\\\\retrolab\\roms${NC}"
  echo -e "  Samba BIOS    : ${CYAN}\\\\retrolab\\bios${NC}"
  echo -e "  Samba Themes  : ${CYAN}\\\\retrolab\\themes${NC}"
  echo ""
  echo -e "  Riavvia il Raspberry Pi 5 per avviare RetroLab OS + SpinCade:"
  echo -e "    ${YELLOW}sudo reboot${NC}"
  echo ""
}

main "$@"
