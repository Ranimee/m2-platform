# M2 Platform

A complete XAMPP/PHP + MySQL project built from the M2 Platform PDF flow.

## What is included

- Role based login
- OpEx interface
  - Dashboard
  - Submit CIP idea
  - See submitted idea history
  - Upload saving documents for validated ideas
- CI Coordinator interface
  - Validate submitted ideas
  - Upload/submit IDM system idea sheet
- Controlling interface
  - Review saving documents
  - Upload final saving sheet
  - Choose Gain 3% or Saving 1.5%
- Plant Manager interface
  - Validate CIP after controlling validation
- PAI interface
  - Convert saving to points
  - Mark employee email notification as sent
- MySQL database schema and seed data

## Requirements

- XAMPP with Apache + MySQL
- VS Code
- Browser

## Install and run

1. Copy this folder to your XAMPP htdocs directory:

   Windows example:
   ```txt
   C:\xampp\htdocs\m2-platform
   ```

   Linux/Mac example:
   ```bash
   /opt/lampp/htdocs/m2-platform
   ```

2. Start XAMPP:
   - Start Apache
   - Start MySQL

3. Open phpMyAdmin:

   ```txt
   http://localhost/phpmyadmin
   ```

4. Import the database:
   - Click Import
   - Choose `database.sql`
   - Click Go

5. Open the app:

   ```txt
   http://localhost/m2-platform/
   ```

## Demo accounts

All accounts use this password:

```txt
password123
```

| Role | Email |
|---|---|
| OpEx | opex@leoni.local |
| CI Coordinator | ci@leoni.local |
| Controlling | controlling@leoni.local |
| Plant Manager | plant.manager@leoni.local |
| PAI | pai@leoni.local |
| Admin | admin@leoni.local |

## VS Code workflow

1. Open VS Code.
2. File > Open Folder.
3. Select `C:\xampp\htdocs\m2-platform`.
4. Edit HTML/CSS/JS/PHP files.
5. Refresh browser at `http://localhost/m2-platform/`.

## Database connection

The default connection is configured for XAMPP:

```php
host: localhost
user: root
password: empty
schema: m2_platform
```

You can edit it in:

```txt
config/db.php
```

## File uploads

Uploaded documents are stored in:

```txt
uploads/
```

Keep this folder writable by Apache/PHP.
