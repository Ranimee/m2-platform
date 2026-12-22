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

![Uploading Screenshot 2026-12-22 213814.png…]()



## Initial Admin account

The fresh database creates only this approved account:

```txt
Email: admin@leoni.local
Temporary password: password123
```

Other users must submit an account request and wait for Admin approval.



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



```txt
uploads/
```

Keep this folder writable by Apache/PHP.
