---
subject: Database Management System
title: Noirbox – Online Movie Ticket Booking
group: Group G5
members: Bhavesh (2510990436); Keshav Gupta (2510990405); Devansh (2510991468); Ruhaan (2510990135)
---

# Abstract

Noirbox sells cinema tickets, so the database has to keep three promises at once. A
booking is stored once. A seat of one screening is sold to one person only. The seat count
and the reports stay correct without anyone typing them by hand.

The schema has twelve tables in third normal form, three views, three triggers, four functions
and four stored procedures. A booking runs inside one transaction that locks the screening
row, and a unique key on the pair of screening and seat rejects a second sale of the same
seat. If any step fails, the transaction rolls back and nothing is left behind.

We tested the database with seventeen use cases on MySQL 8.0.46, using six cities, ten
theatres, twelve films and 309 screenings. Each case behaved as designed. The booking
procedure reduced the available count by the number of seats in the same transaction. A
repeated request for the same seat failed with error 1062 and left no partial booking.
Cancelling restored the count, and `EXPLAIN` showed the show listing using the index on film
and date instead of reading the whole table. The sample data is small, so we did not measure
concurrent load, backup schedules or long-term growth.

# 1. Introduction

## 1.1 Background

A cinema chain sells the same film in many theatres and many times a day. Two facts decide
what a customer can buy: which screening is running and which seats of that screening are
still free. A seat number alone is not enough information, because seat C1 at a morning
show and seat C1 at an evening show belong to different screenings and to different
customers. The data model therefore treats one screening as the unit of sale, and a seat is
identified by the screening together with the seat number.

## 1.2 Where the data comes from

The application has three parts. A React website shows the pages, a Java program answers the
requests and holds the business rules, and the MySQL database stores the rows. The website
never talks to the database directly. The Java program reads and writes through JDBC, and
the website receives the result as JSON. Figure 1 shows the three layers.

```
                    VISITOR (web browser)
                             |
                             | picks a city, a movie, a show, the seats and pays
                             v
            +-------------------------------+
            | REACT WEBSITE                 |   Front End Engineering-II
            | Project-1-main/               |
            | shows the pages, sends JSON   |
            +---------------+---------------+
                            |  HTTP request: /api/...
                            v
            +-------------------------------+
            | JAVA API                      |   Programming in Java
            | java-app/                     |
            | checks the rules, saves data  |
            +---------------+---------------+
                            |  JDBC + SQL
                            v
            +-------------------------------+
            | MYSQL DATABASE                |   Database Management System
            | database/  noirbox_db         |
            | 12 tables, 3 views,           |
            | 3 triggers, 8 routines        |
            +-------------------------------+
```

Caption: The database is the last layer and it enforces the rules that must never break.

## 1.3 Project scope

This report covers the database layer only: the schema, the constraints, the queries, the
stored programs and the demonstration of each use case. The website and the Java program are
described in their own reports. The schema is the same one that the other two parts use, so
a row created from the console program appears on the website and the reverse.

## 1.4 Project objectives

The first objective is a schema that stores every fact once. A city name is stored in the
city table and nowhere else, so a rename changes one row. A film title is stored in the film
table, so a booking refers to the film through the screening and not by copying the title.

### 1.4.1 Store one row per seat

A booking is money, a customer and a status. A seat is the unit that can clash with another
customer. The design therefore uses two tables. The booking table holds one row per
purchase, and the seat table holds one row per seat, with the price of that seat and a unique
key on the screening and seat pair. The pair is what makes a double sale impossible, and it
is also the smallest unit that a cancellation has to remove.

### 1.4.2 Sell a seat once

Two customers can open the same screening and click the same seat within the same second.
The database must keep the first request and refuse the second one, and it must not leave a
half-saved booking behind. The booking procedure does this in one transaction: it locks the
screening row, inserts the booking and its seats, and commits. If a seat is already taken,
the unique key raises an error, the handler rolls the whole transaction back, and the
application receives a clear failure.

### 1.4.3 Keep the counts and the reports correct

The seat counter of a screening is a number that many pages read and few operations change.
If the application maintained it, one missed update would make the website disagree with
its own data. The design keeps the counter in the screening table and changes it only from
triggers that fire on the seat table. In the same way, the audience rating is computed from
stored reviews through a view, so a poster never shows a hand-typed score.

## 1.5 Significance of the project

### 1.5.1 Rules inside the database

A rule written in the application protects only the paths that use that application. A rule
written in the schema protects every path, including a direct SQL session. In this project
the price of a seat, the availability counter, the verdict of a review and the ban on a
double sale all live inside MySQL. A demonstration that opens the MySQL client and repeats
the same request gets the same protection.

### 1.5.2 Engineering significance

The database makes the correctness of the application measurable. A wrong total is a wrong
row. A lost seat is a missing row or a wrong counter. A slow page is a query without an
index. We therefore treated three kinds of evidence as results: the output of each use case,
the error raised by a repeated booking, and the plan that MySQL chooses for the show
listing. Section 4 presents all three.

# 2. Problem Definition and Requirements

## 2.1 Problem statement

Build a relational database for a cinema chain that records which film plays in which
theatre, on which date and at what time, at what price, and which seats each customer has
booked. The database must guarantee that a seat of a screening is never sold twice, must keep
the seat count correct by itself, and must answer reporting questions such as revenue per
theatre and average audience rating per film.

## 2.2 Functional requirements

The schema must support a city and theatre list, a film catalogue with genres and cast, and
a screening list for a film, a city and a date. A customer must be able to create a booking
of one or more seats, see the seats of a booking, list the bookings of one email address and
cancel a booking. A cancelled booking must release its seats to other customers. A customer
must be able to write one review per film with a rating, a headline and tags, and other
customers must be able to mark a review as helpful. Management needs revenue per theatre,
tickets sold per screening and the average rating per film.

## 2.3 Quality requirements

Every change that spans two tables must be atomic, so a booking never exists without its
seats. Two customers who request the same seat at the same time must not both succeed. The
seat counter must match the seat rows at all times, and a review rating must stay inside the
allowed range. A report query must return in a reasonable time on the full table, which
requires indexes on the columns used for filtering and joining. The database must also allow
a limited account for the application, so the application cannot drop a table.

## 2.4 Software and hardware requirements

The database runs on MySQL 8.0.46 with the InnoDB storage engine and the `utf8mb4` character
set. The schema, the triggers, the sample data and the routines are supplied as five SQL
files, so the database can be rebuilt on any machine with a MySQL client. The demonstration
used the command line client and MySQL Workbench on a Windows laptop. No other software is
needed to reproduce section 4, because the files contain the data as well as the structure.
The project states no minimum processor speed or memory size; a laptop with 4 GB of memory
loads the sample data in under ten seconds.

## 2.5 Data sets and test conditions

The sample data describes six cities, ten theatres, twelve films with their genres and cast,
and 309 screenings for three dates. It also loads five customers, three bookings with six
seats and a set of reviews with tags. The screenings are generated for the day of the load
and the two following days, so the "now showing" queries always return rows. The evaluation
ran the five files in order and then executed the seventeen use cases in one session. The
screenshots in section 4 are the output of that run; they were taken from a freshly loaded
database, so the counters and the audit log start from a known state.

# 3. Proposed Design and Methodology

## 3.1 Entities and relationships

The model has eight main entities and two bridge tables. A city has many theatres, a theatre
has many screenings, and a film has many screenings. A customer makes many bookings, a
booking contains many seats, and a film receives many reviews. Genres and cast are
multi-valued, so they are stored as separate rows rather than as a list inside one column.
Figure 2 shows the relationships.

```
CITY (1) ------ has ------> (M) THEATRE
THEATRE (1) --- hosts ----> (M) MOVIE_SHOW <---- screened as ---- (1) MOVIE
MOVIE (1) ----- has ------> (M) MOVIE_GENRE ----> (1) GENRE
MOVIE (1) ----- has ------> (M) MOVIE_CAST
APP_USER (1) -- makes ----> (M) BOOKING -------> (1) MOVIE_SHOW
BOOKING (1) --- contains -> (M) BOOKING_SEAT --> (1) MOVIE_SHOW
APP_USER (1) -- writes ---> (M) REVIEW --------> (1) MOVIE
REVIEW (1) ---- tagged ---> (M) REVIEW_TAG
                 (booking_seat and audit_log are written by triggers)
```

Caption: Entities and their relationships, with the cardinality at each end.

A seat row belongs to a booking and also points to the screening, because the unique key
needs the screening. The audit table has no relationship to the other tables; it records
what changed, so it can be read without joining anything.

## 3.2 Relational schema

Table 1 lists the twelve tables with their purpose and their main columns. The full
definition, with types and defaults, is in `database/01_schema.sql`.

| Table | Main columns | Purpose |
|---|---|---|
| `city` | `city_id`, `city_name`, `state_name`, `slug` | the cities in the city picker |
| `theatre` | `theatre_id`, `theatre_name`, `chain`, `city_id`, `slug` | a cinema inside a city |
| `movie` | `movie_id`, `title`, `language`, `duration_min`, `movie_status`, `poster_url` | one film in the catalogue |
| `movie_genre` | `movie_id`, `genre` | the genres of a film, one row each |
| `movie_cast` | `movie_id`, `actor_name`, `position` | the cast, in credit order |
| `movie_show` | `show_id`, `movie_id`, `theatre_id`, `show_date`, `show_time`, `format`, `price`, `seats_available` | one screening |
| `app_user` | `user_id`, `full_name`, `email`, `phone` | one customer |
| `booking` | `booking_id`, `user_id`, `show_id`, `seat_count`, `total_amount`, `payment_method`, `booking_status` | one purchase |
| `booking_seat` | `booking_id`, `show_id`, `seat_no`, `price` | one seat of one purchase |
| `review` | `review_id`, `movie_id`, `user_id`, `rating`, `verdict`, `headline`, `likes` | one audience review |
| `review_tag` | `review_id`, `tag` | the tags of a review |
| `audit_log` | `log_id`, `table_name`, `action_name`, `detail`, `logged_at` | a record written by the triggers |

Caption: The twelve tables of the schema and the data each one keeps.

## 3.3 Keys and constraints

Every table has a primary key. The seat table uses a composite key of the booking and the
seat number, because the same seat number can appear in many bookings of different
screenings. Table 2 lists the constraints that carry the business rules.

| Constraint | Type | Rule it enforces |
|---|---|---|
| `booking_seat` primary key `(booking_id, seat_no)` | primary key | a seat appears once in one booking |
| `uq_seat_per_show` on `(show_id, seat_no)` | unique | a seat of a screening is sold once |
| `app_user.email` | unique | one account per email address |
| `uq_show_slot` on film, theatre, date, time, format | unique | a screening is not listed twice |
| `booking.user_id`, `booking.show_id` | foreign key | a booking always points to a real customer and screening |
| `booking_seat.booking_id` | foreign key, cascade | deleting a booking removes its seats |
| `review.rating` between 1 and 10 | check | the rating stays in range |
| `movie_show.price` above zero | check | a screening has a real price |
| `booking.booking_status` | enum | the status is one of the allowed values |

Caption: The constraints and the rule each one carries.

Two of these constraints matter more than the rest in the demonstration. The unique key on
the screening and seat pair is the physical reason why a double sale fails, and the foreign
key with cascade delete is the reason why a booking can never be left without its seats.

## 3.4 Normalization

The first version of the data was one wide sheet written from the screens, with genres and
seats inside single columns. Table 3 records what changed and why.

| Form | Problem found | Change made |
|---|---|---|
| Un-normalized | genres, cast and seats held several values in one column | one row per value |
| First normal form | the same problem, seen per table | `movie_genre`, `movie_cast`, `review_tag`, `booking_seat` |
| Second normal form | a non-key column depended on part of a key | the seat price depends on the whole key of `booking_seat` |
| Third normal form | `theatre` stored the city name and state | moved to `city`; `theatre` keeps `city_id` |
| Boyce-Codd normal form | every determinant must be a key | checked each table; all determinants are keys |

Caption: The normalization steps from the first sheet to the final schema.

The wide sheet also repeated the film title and the customer email inside every booking. In
the final schema a booking stores two identifiers instead, and the title and the email are
read through a join. The seat counter is the one value that is deliberately stored twice,
once as a number in the screening row and once as the seat rows. It is kept honest by
triggers, which is cheaper than counting the seat rows on every page load.

## 3.5 Views

Three views answer the questions that the website asks most often. `v_show_details` joins
the screening with the film, the theatre and the city, so the show listing is one short
query. `v_movie_rating` groups the reviews of a film and returns the count, the average and
the percentage of ratings of eight or more. `v_booking_summary` returns one row per booking
with the customer, the film, the seats and the amount, which is what the booking history
needs. A view stores no rows of its own; it always shows the current state of the tables
behind it.

## 3.6 Stored functions

Four functions return a single value and can be used inside a query. Table 4 lists them.

| Function | Input | Returns |
|---|---|---|
| `fn_seat_category` | a seat number | `Premium`, `Executive` or `Normal` from the row letter |
| `fn_seat_price` | a screening and a seat | the base price multiplied by 1.55, 1.20 or 1.00, rounded |
| `fn_recommend_percent` | a film | the percentage of reviews with a rating of eight or more |
| `fn_loyalty_points` | a customer | one point for every hundred rupees spent on confirmed bookings |

Caption: The four stored functions.

The price function is the reason why the website, the console program and a plain SQL
session all show the same amount for a seat. The row letter is the only input that decides
the category, so a seat in row A costs 1.55 times the base price in every screening.

## 3.7 Stored procedures

Four procedures carry the operations that change more than one row. Table 5 lists them with
the language features each one demonstrates.

| Procedure | What it does | Language features |
|---|---|---|
| `sp_book_ticket` | books one or more seats and returns the booking id and the total | transaction, `SELECT ... FOR UPDATE`, `WHILE`, `SIGNAL`, exit handler, rollback |
| `sp_cancel_booking` | cancels a booking, removes the seats and returns a message | transaction, `IF` and `ELSEIF`, status update, row lock |
| `sp_theatre_report` | prints revenue and occupancy for each theatre of a city | cursor, `LOOP`, `FETCH`, handler for `NOT FOUND` |
| `sp_movie_show_report` | prints the screenings of a film with the seats sold | cursor, correlated sub-query, formatted output |

Caption: The four stored procedures and the features each one shows.

The booking procedure is the centre of the design. It reads the screening row with a lock,
so a second request waits instead of reading a stale count. It then inserts the booking,
inserts one seat row per seat, and lets the triggers reduce the counter. Any error moves
control to the exit handler, which rolls the transaction back and passes the message to the
caller.

## 3.8 Triggers

Three triggers keep the derived data correct. Two of them fire on the seat table. An insert
reduces the available count of the screening by one and writes a row to the audit log; a
delete increases the count by one and writes its own row. The third trigger fires before a
review is inserted, rejects a rating outside the allowed range with `SIGNAL`, trims the
headline and derives the verdict from the rating.

Because the counter changes only inside these triggers, an application bug cannot make the
counter drift. The audit rows also give the demonstration a second kind of proof: after a
booking, the log names the booking and the seat that caused the change.

## 3.9 Transactions and concurrency

A booking is one transaction. The procedure starts it implicitly, locks the screening row,
writes the booking and the seats, and commits at the end. If any statement fails, the
handler rolls back, so the booking row and the seat rows disappear together. The thirteenth
use case in section 4 shows the same behaviour without a procedure: a manual transaction
inserts a booking, counts it inside the transaction, and the rollback returns the count to
zero.

Isolation comes from the row lock and from the default level of InnoDB. The second request
for the same seat waits for the first transaction to finish, then reads the updated count.
If it still tries the same seat, the unique key rejects the insert. Durability comes from
the InnoDB redo log, which writes a committed transaction to disk before the commit returns.

## 3.10 Indexing

Six indexes cover the queries that the pages run most often. `idx_show_movie_date` serves
the show listing for a film and a date, `idx_show_theatre` serves the theatre report,
`idx_booking_user` serves the booking history, `idx_booking_show` serves occupancy,
`idx_review_movie` serves the rating view and `idx_movie_status` serves the two catalogue
lists. The unique keys also act as indexes, so the double sale check is cheap.

## 3.11 Security

The application connects with its own account rather than with the administrator account.
The account receives `SELECT`, `INSERT`, `UPDATE`, `DELETE` and `EXECUTE` on the database,
and the right to drop a table is revoked. Use case fifteen shows the creation, the grant, the
check and the removal of such an account. The Java program uses prepared statements for
every query, so a film title or an email address cannot change the shape of a statement.

## 3.12 Evaluation method

We loaded the database from the five SQL files in order, opened one client session and ran
`database/05_use_cases.sql`. Each use case has a comment with its number and its question,
so the output of each one can be matched to the section below. We captured the screen after
each use case. For the booking cases we read the seat counter and the audit log before and
after the call, and for the last case we read the query plan with `EXPLAIN`. The run used
MySQL 8.0.46 on the day of the demonstration, so the screenings were dated that day.

# 4. Results

## 4.1 Films that are showing

The first use case lists the films whose status is `now-showing`. The query filters on the
status column, orders the rows by popularity and returns the title, the language, the
duration and the rating. Twelve films are in the catalogue, and the list returns the films
that can be booked today.

![UC1 output](screenshots/UC01.png)

Caption: Films that are showing, ordered by popularity.

## 4.2 Screenings of one film in one city

The second use case answers the question that the show page asks. It joins four tables:
the screening with the film, the theatre and the city, and filters on the film title, the
city name and the date. The output shows one row per screening with the theatre, the time,
the format, the price and the seats left.

![UC2 output](screenshots/UC02.png)

Caption: Screenings of one film in one city on one date, from a four-table join.

## 4.3 Seats of a screening with price and status

The third use case builds the seat map in SQL. A derived table produces the seat numbers of
one screening, a left join marks the seats that appear in a booking, and a stored function
returns the price of each seat. The output has one row per seat with the category, the price
and a flag that says whether the seat is booked.

![UC3 output](screenshots/UC03.png)

Caption: Seat map of one screening with category, price and booking status.

## 4.4 Booking a ticket

The fourth use case calls `sp_book_ticket` with a customer, a screening, two seats and a
payment method. The procedure returns the new booking identifier and the total amount. The
output shows both values and, in the following statements, the booking row and the two seat
rows that the call created.

![UC4 output](screenshots/UC04.png)

Caption: A booking created by the stored procedure, with the returned identifier and total.

## 4.5 Cancelling a booking

The fifth use case calls `sp_cancel_booking`. The procedure removes the seat rows, so the
delete trigger returns the seats to the pool, and it changes the status of the booking to
`CANCELLED` instead of deleting it. The output shows the message, the new status and the
counter after the call.

![UC5 output](screenshots/UC05.png)

Caption: Cancellation of a booking and the seats released by the delete trigger.

## 4.6 Average rating and recommendation percentage

The sixth use case groups the reviews by film. It uses `COUNT`, `AVG` and a `CASE` expression
to count the ratings of eight or more, then divides the two counts to get a percentage, and
keeps the films with enough reviews through `HAVING`. The output is the table that the
verdict card on the film page reads.

![UC6 output](screenshots/UC06.png)

Caption: Audience rating and recommendation percentage per film.

## 4.7 Revenue per theatre

The seventh use case joins bookings with screenings, theatres and cities, sums the amount of
the confirmed bookings and counts the tickets. It groups by theatre and keeps only the
theatres with a sale above zero through `HAVING`. This is the query behind the revenue
report of the manager.

![UC7 output](screenshots/UC07.png)

Caption: Revenue and tickets sold per theatre.

## 4.8 Films above the average rating

The eighth use case compares each film with the average of all films. The inner query
returns one number, the average rating, and the outer query keeps the films above it. The
output shows that a sub-query can be used as a value inside a comparison.

![UC8 output](screenshots/UC08.png)

Caption: Films rated above the average of the whole catalogue.

## 4.9 Customers who booked or reviewed

The ninth use case joins two sets of customers, the ones with a booking and the ones with a
review, with `UNION`. `UNION` removes the duplicates, so a customer who did both appears
once. The output also shows the second list built with `IN` and a sub-query, which returns
the same rows in a different way.

![UC9 output](screenshots/UC09.png)

Caption: Customers who booked or reviewed, built with UNION.

## 4.10 Screenings without a booking

The tenth use case finds the screenings that no customer has booked yet. It uses
`NOT EXISTS` with a correlated sub-query, which stops at the first matching row and is
cheaper than counting the bookings of every screening. The output lists the screenings that
the manager can still promote.

![UC10 output](screenshots/UC10.png)

Caption: Screenings that have no booking, found with NOT EXISTS.

## 4.11 The three views

The eleventh use case reads each view. `v_show_details` returns the screening with the film,
the theatre and the city in one row, `v_movie_rating` returns the audience numbers per film,
and `v_booking_summary` returns one row per booking. The output shows the columns of the
three views and proves that each one returns current data.

![UC11 output](screenshots/UC11.png)

Caption: Output of the three views created in the schema.

## 4.12 One booking with all its seats

The twelfth use case returns a booking as a single line. It joins the seats of the booking
and groups them with `GROUP_CONCAT`, so the list of seats arrives in one column next to the
customer, the film and the amount. This is the shape that the ticket page needs.

![UC12 output](screenshots/UC12.png)

Caption: One booking with all of its seats in a single row.

## 4.13 A manual transaction

The thirteenth use case repeats the booking steps without a procedure. It starts a
transaction, inserts a booking, counts the rows inside the transaction and then tries to
insert a seat that is already sold. The duplicate insert fails with error 1062 and the
`ROLLBACK` removes the booking, so the final count is zero. The output shows the error and
the empty result.

![UC13 output](screenshots/UC13.png)

Caption: A manual transaction, the duplicate key error and the rollback.

## 4.14 Cursor reports

The fourteenth use case calls two procedures that use cursors. The first walks the theatres
of a city and prints a line for each one, and the second walks the screenings of a film and
prints the seats sold for each. The handler for `NOT FOUND` ends each loop when the cursor
runs out of rows.

![UC14 output](screenshots/UC14.png)

Caption: Cursor reports for a theatre and for a film.

## 4.15 A limited database user

The fifteenth use case creates an account for the application, grants it the rights it
needs, reads the grant list, removes one right and drops the account. The output proves that
the database administrator can give access table by table and can take it back without
touching the data.

![UC15 output](screenshots/UC15.png)

Caption: Creating a limited user, checking the grants and revoking a right.

## 4.16 Trigger evidence

The sixteenth use case shows the triggers at work. It reads the seat counter, books a seat,
reads the counter again and then reads the last rows of the audit log. The counter is one
less and the log names the booking and the seat. Nobody typed either value.

![UC16 output](screenshots/UC16.png)

Caption: Seat counter and audit log after a booking, both changed by a trigger.

## 4.17 Query plan for the show listing

The seventeenth use case runs `EXPLAIN` on the show listing query. The plan names
`idx_show_movie_date` as the key and shows a small row estimate, so MySQL finds the
screenings of one film on one date through the index instead of reading the whole table.

![UC17 output](screenshots/UC17.png)

Caption: The show listing query uses the index on film and date.

## 4.18 Summary of results

Table 6 groups the seventeen use cases by the SQL feature each one demonstrates. Every case
returned rows or a message as designed, and the two failure cases produced the expected
error and the expected rollback.

| Area | Use cases | Result |
|---|---|---|
| Basic queries, joins, sub-queries | UC1, UC2, UC7, UC8, UC9, UC10, UC12 | rows returned as designed |
| Functions and views | UC3, UC6, UC11 | prices and audience numbers from the database |
| Procedures, cursors and transactions | UC4, UC5, UC13, UC14 | booking and cancellation inside one transaction |
| Access control and indexing | UC15, UC17 | limited account and index confirmed |
| Triggers | UC16 | counter and audit log changed without a statement |

Caption: The seventeen use cases grouped by the feature they demonstrate.

## 4.19 Limitations

The sample data is small, with twelve films and three bookings, so the timing of the queries
is not representative of a cinema chain. The concurrency rule was demonstrated by repeating
a request in one session, not by two sessions that overlap. The backup step was shown as a
command, and no restore was performed. The seat layout is shared by all theatres, because
the project stores one layout of 136 seats rather than a layout per screen.

## 4.20 Conclusion

The database stores every fact that the application shows, and it carries the rules that
must never break. The schema removes the repeated values of the first sheet, the constraints
and the triggers keep the counters and the ratings correct, and the stored procedure makes a
booking atomic. The seventeen use cases show the queries, the routines, the transactions,
the access control and the query plan in their real output. The same schema serves the
website and the Java program, so the three parts of the project can be demonstrated
together.

# References

Database schema and routines

Noirbox project team. (2026). Schema, constraints and views [SQL source]. `database/01_schema.sql`.

Noirbox project team. (2026). Triggers for availability and review checks [SQL source]. `database/02_triggers.sql`.

Noirbox project team. (2026). Sample data for the demonstration [SQL data]. `database/03_sample_data.sql`.

Noirbox project team. (2026). Functions and stored procedures [SQL source]. `database/04_procedures_functions.sql`.

Noirbox project team. (2026). Seventeen use cases with their output [SQL source]. `database/05_use_cases.sql`.

Documentation and evidence

Noirbox project team. (2026). Commands to demonstrate the database [Notes]. `database/DBMS_DEMO_COMMANDS.md`.

Noirbox project team. (2026). Database report and figures [Project notes]. `docs/DBMS_Report.md`.

Figures 3 to 19 show the output of the use cases on MySQL 8.0.46, captured on 13 December
2026. Table 6 summarises the same run. The cover follows the Department of Computer Science
and Engineering circular dated 3 November 2026.
