# Appledev – Linux User and SFTP Isolation Setup

## 1. Goal

Create a restricted Linux/Webmin developer account named `appledev`.

Intended permissions:

- Access the Webmin dashboard.
- Access only `/var/www/apple.brakis.id.lv/`.
- Edit website files.
- Use Git with restricted permissions.
- Use predefined terminal commands only.
- View Apache Webserver configuration without modifying it.
- No access to other websites or system administration.

**Current progress:** Linux user creation, website ownership and SFTP chroot preparation.

## 2. Create Linux User

Command executed:

```bash
sudo adduser appledev
```

## 3. Change Website Directory Ownership

Initially checked directory permissions:

```bash
ls -ld /var/www/apple.brakis.id.lv
```

Output:

```text
drwxrwxr-x 2 pi pi 4096 Dec 23 03:04 /var/www/apple.brakis.id.lv
```

Changed ownership:

```bash
sudo chown -R appledev:pi /var/www/apple.brakis.id.lv
```

Checked again:

```bash
ls -ld /var/www/apple.brakis.id.lv
```

Output:

```text
drwxrwxr-x 2 appledev pi 4096 Dec 23 03:04 /var/www/apple.brakis.id.lv
```

Final ownership:

- Owner: `appledev`
- Group: `pi`
- Permissions: `775`

## 4. Prepare SFTP Chroot Directory

Executed:

```bash
sudo mkdir -p /var/sftp/appledev
sudo chown root:root /var/sftp
sudo chown root:root /var/sftp/appledev
sudo chmod 755 /var/sftp /var/sftp/appledev
```

Created the directory structure for the website:

```bash
sudo mkdir -p /var/sftp/appledev/var/www/apple.brakis.id.lv
```

Mounted the original website directory inside the SFTP jail:

```bash
sudo mount --bind /var/www/apple.brakis.id.lv /var/sftp/appledev/var/www/apple.brakis.id.lv
```

## 5. Configure Persistent Bind Mount

Edited:

```bash
sudo nano /etc/fstab
```

Added this line at the bottom:

```text
/var/www/apple.brakis.id.lv /var/sftp/appledev/var/www/apple.brakis.id.lv none bind 0 0
```

The file currently contains:

```text
LABEL=writable  /       ext4    discard,errors=remount-ro       0 1
LABEL=system-boot       /boot/firmware  vfat    defaults        0       1
UUID=xxxx /mnt/webdata ext4 defaults 0 2
/var/www/apple.brakis.id.lv /var/sftp/appledev/var/www/apple.brakis.id.lv none bind 0 0
```

Applied mount configuration:

```bash
sudo mount -a
```

Verified:

```bash
findmnt /var/sftp/appledev/var/www/apple.brakis.id.lv
```

Exact output:

```text
TARGET                                        SOURCE                                                     FSTYPE OPTIONS
/var/sftp/appledev/var/www/apple.brakis.id.lv /dev/mmcblk0p2[/mnt/ssd-ventoy/webdata/apple.brakis.id.lv] ext4   rw,relat
```

**Result:** The bind mount is working.

## 6. SSH

### A. Configure SSH

Edit:

```bash
sudo nano /etc/ssh/sshd_config
```

Add:

```text
Match User appledev
    ChrootDirectory /var/sftp/appledev
    ForceCommand internal-sftp
    AllowTcpForwarding no
    X11Forwarding no
    PermitTunnel no
```

### B. Validate SSH Configuration

```bash
sudo sshd -t
```

### C. Reload SSH

```bash
sudo systemctl reload ssh
```

Keep the existing SSH session open while testing.

### D. Test SFTP from Windows

```cmd
sftp appledev@YOUR_SERVER_IP
```

Navigate to:

```text
cd var/www/apple.brakis.id.lv
ls
```

The website should be accessible inside the restricted SFTP environment.

### E. Configure Webmin

Still pending:

- Create/restrict Webmin account `appledev`.
- Configure File Manager restrictions.
- Configure predefined Custom Commands.
- Configure Git permissions.
- Configure read-only Apache visibility.

## 7. Current Directory Structure

```text
/var/www/
└── apple.brakis.id.lv/              ← Actual website

/var/sftp/
└── appledev/                        ← Chroot jail (root:root)
    └── var/
        └── www/
            └── apple.brakis.id.lv/  ← Bind mount of actual website
```

**Important:** The website has not been moved. Both paths reference the same underlying files.
