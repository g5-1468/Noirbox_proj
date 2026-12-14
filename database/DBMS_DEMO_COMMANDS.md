# DBMS — commands in order for the teacher

Open the MySQL client (MySQL Workbench, or the command line):

```bash
mysql -u root -p
```

Type the local MySQL password. Then run the steps below in order. The booking demo
reduces the seat count and cancellation restores it. The cancelled booking and audit
entries stay in the database as history.

---

## Step 1 — the database exists

```sql
SHOW DATABASES;
```

`noirbox_db` appears in the list.

## Step 2 — open the database

```sql
USE noirbox_db;
```

## Step 3 — the 12 tables

```sql
SHOW TABLES;
```

```
app_user   audit_log   booking   booking_seat   city   movie
movie_cast   movie_genre   movie_show   review   review_tag   theatre
```

## Step 4 — the 3 views

```sql
SHOW FULL TABLES WHERE Table_type = 'VIEW';
```

```
v_booking_summary   v_movie_rating   v_show_details
```

## Step 5 — the triggers

```sql
SHOW TRIGGERS;
```

Three rows: `trg_booking_seat_after_insert`, `trg_booking_seat_after_delete`,
`trg_review_before_insert`.

## Step 6 — the procedures and the functions

```sql
SHOW PROCEDURE STATUS WHERE Db = 'noirbox_db';
SHOW FUNCTION STATUS  WHERE Db = 'noirbox_db';
```

Four procedures: `sp_book_ticket`, `sp_cancel_booking`, `sp_theatre_report`,
`sp_movie_show_report`.
Four functions: `fn_seat_category`, `fn_seat_price`, `fn_recommend_percent`,
`fn_loyalty_points`.

## Step 7 — where the data is physically stored

```sql
SHOW VARIABLES LIKE 'datadir';
```

The path varies by computer. With `innodb_file_per_table` enabled, InnoDB usually stores
each table's data and indexes in a `.ibd` file inside the `noirbox_db` subfolder. Check
the setting and path on the computer where you are presenting; do not edit these files
directly.

```sql
SELECT table_name, data_length, index_length
FROM information_schema.tables
WHERE table_schema = 'noirbox_db'
ORDER BY table_name;
```

`data_length` is the size of the rows, `index_length` the size of the indexes.

## Step 8 — count what is stored

```sql
SELECT 'movie' AS table_name, COUNT(*) AS rows_stored FROM movie
UNION ALL SELECT 'movie_show', COUNT(*) FROM movie_show
UNION ALL SELECT 'app_user',   COUNT(*) FROM app_user
UNION ALL SELECT 'booking',    COUNT(*) FROM booking
UNION ALL SELECT 'booking_seat', COUNT(*) FROM booking_seat
UNION ALL SELECT 'review',     COUNT(*) FROM review;
```

After a fresh load, the sample data contains 12 movies and 309 shows. Booking totals can
change during a demonstration. The show count is high because the sample data makes shows
for three days in every theatre.

## Step 9 — look at real rows

```sql
SELECT city_id, city_name, state_name FROM city;
SELECT theatre_id, theatre_name, city_id FROM theatre;
SELECT movie_id, slug, title, language, movie_status FROM movie LIMIT 5;
SELECT show_id, movie_id, theatre_id, show_date, show_time, price, seats_available
FROM movie_show LIMIT 5;
```

`movie.slug` and `theatre.slug` are the ids the website uses (`spiderman`,
`pvr-palladium`), so the same rows serve the React site and the SQL demo.

## Step 10 — the seats of one show, with price and booked status

```sql
SELECT ms.show_id, ms.price AS base_price,
       fn_seat_category('A1') AS row_a,
       fn_seat_category('C1') AS row_c,
       fn_seat_category('G1') AS row_g,
       fn_seat_price(ms.show_id, 'A1') AS price_a1,
       fn_seat_price(ms.show_id, 'G1') AS price_g1
FROM movie_show ms
WHERE ms.show_id = 1;
```

Premium rows cost the base price × 1.55, Executive × 1.20, Normal × 1.00.
The price comes from the database function, not from the Java code.

## Step 11 — book a ticket, and prove the trigger fired

```sql
SELECT show_id, seats_available AS before_booking FROM movie_show WHERE show_id = 1;

CALL sp_book_ticket(1, 1, 'A9,A10', 'UPI', @new_booking, @new_total);
SELECT @new_booking AS booking_id, @new_total AS total_amount;

SELECT show_id, seats_available AS after_booking FROM movie_show WHERE show_id = 1;

SELECT * FROM booking WHERE booking_id = @new_booking;
SELECT * FROM booking_seat WHERE booking_id = @new_booking;
SELECT * FROM audit_log ORDER BY log_id DESC LIMIT 2;
```

`before_booking` minus `after_booking` is 2. Nobody typed that number: the trigger
`trg_booking_seat_after_insert` changed it, and the same trigger wrote the two
`audit_log` rows. `booking_seat` holds one row per seat.

## Step 12 — the same seat cannot be sold twice

```sql
CALL sp_book_ticket(2, 1, 'A9', 'UPI', @dup_id, @dup_total);
```

MySQL answers `ERROR 1062 (23000): Duplicate entry '1-A9' for key
'booking_seat.uq_seat_per_show'`. The procedure rolled the whole booking back, so no
half booking is left:

```sql
SELECT COUNT(*) AS rows_for_user_2 FROM booking WHERE user_id = 2 AND show_id = 1;
```

This is the unique key `uq_seat_per_show` on `(show_id, seat_no)` doing the work.
`SHOW INDEX FROM booking_seat;` shows it. Keep the same MySQL window open for step 13,
because `@new_booking` lives only in that session.

## Step 13 — cancel the booking and get the seats back

```sql
CALL sp_cancel_booking(@new_booking, @msg);
SELECT @msg AS message;
SELECT booking_status FROM booking WHERE booking_id = @new_booking;
SELECT seats_available AS after_cancel FROM movie_show WHERE show_id = 1;
SELECT * FROM audit_log ORDER BY log_id DESC LIMIT 2;
```

The status is `CANCELLED` and the seat count is back to the first value. The delete
trigger added the seats back. The booking row stays, so the history is kept.

## Step 14 — a manual transaction with rollback

```sql
START TRANSACTION;
INSERT INTO booking (user_id, show_id, seat_count, subtotal, convenience_fee,
                     total_amount, payment_method)
VALUES (3, 2, 1, 0, 0, 0, 'CARD');
SELECT COUNT(*) AS inside_transaction FROM booking WHERE user_id = 3 AND show_id = 2;
ROLLBACK;
SELECT COUNT(*) AS after_rollback FROM booking WHERE user_id = 3 AND show_id = 2;
```

1 row inside the transaction, 0 rows after `ROLLBACK`. This is atomicity: the change is
undone as if it never happened.

## Step 15 — the query uses an index

```sql
EXPLAIN SELECT show_id, show_time FROM movie_show
WHERE movie_id = 1 AND show_date = CURDATE();
```

The `key` column shows `idx_show_movie_date`, and `rows` is small, so MySQL does not
read the whole table. `SHOW INDEX FROM movie_show;` lists every index.

## Step 16 — the views

```sql
SELECT * FROM v_show_details LIMIT 5;
SELECT * FROM v_movie_rating ORDER BY avg_rating DESC LIMIT 5;
SELECT * FROM v_booking_summary;
```

A view is a saved query: it has no rows of its own, it always shows the current rows of
the tables behind it.

## Step 17 — users and rights (DCL)

```sql
CREATE USER 'demo_reader'@'localhost' IDENTIFIED BY 'Demo@123';
GRANT SELECT ON noirbox_db.* TO 'demo_reader'@'localhost';
SHOW GRANTS FOR 'demo_reader'@'localhost';
REVOKE SELECT ON noirbox_db.* FROM 'demo_reader'@'localhost';
DROP USER 'demo_reader'@'localhost';
```

This shows that a database administrator can give and take rights table by table.

## Step 18 — a backup file

```bash
mysqldump -u root -p noirbox_db > noirbox_backup.sql
```

The file holds the `CREATE TABLE` statements and every `INSERT`, so the whole database
can be rebuilt from it.

---

## If the database is empty

Run the five files in this order, then start again at step 1:

```bash
mysql -u root -p < database/01_schema.sql
mysql -u root -p < database/02_triggers.sql
mysql -u root -p < database/03_sample_data.sql
mysql -u root -p < database/04_procedures_functions.sql
mysql -u root -p < database/05_use_cases.sql
```

