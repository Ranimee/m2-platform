# M2 Platform database recovery

The included `database.sql` is a clean installer for the current PHP code. It creates all 12 tables, including the Innovation and participant-split columns that were missing from the older SQL file.

## Install locally or on the server

1. Start Apache and MySQL in XAMPP.
2. Make sure `innodb_force_recovery` is removed or commented out in `C:\xampp\mysql\bin\my.ini`.
3. Open phpMyAdmin and select **Importer**.
4. Choose `database.sql`, then click **Importer** at the bottom.
5. Copy the project folder to `C:\xampp\htdocs\m2-platform`.
6. If the database does not use XAMPP defaults, edit `config/db.php`.
7. For email delivery and the server URL, edit `config/mail.php`.
8. Open `http://localhost/m2-platform/`.

## Initial Admin login

- Email: `admin@leoni.local`
- Password: `password123`

No other approved user accounts are created. New users must request an account and wait for Admin approval. Replace the temporary Admin password before production use.

## Important recovery note

This installer recreates a working database structure, but it does not recover historical rows from the damaged InnoDB files. Keep your old `data_damaged` folder and the archive containing the `.frm` and `.ibd` files. A database specialist may still be able to extract some old records from them later.

Do not copy `ibdata1` or individual `.ibd` files into a new XAMPP data folder. They must match their original InnoDB system files and logs; mixing them causes the "log sequence number is in the future" and `#1932` errors.
