# NOIRBOX — Online Movie Ticket Booking System

**Vercel production website:** <https://noirboxproj.vercel.app>
**Freebuff hosted backend/site:** <https://noirbox-cinema-g6br4p.freebuff.site>

One project, four parts: the project overview, then the DBMS part, the Java part and the
Front End part.

---

# Part 1 — Project Overview

## What the project does

NOIRBOX is a cinema ticket booking system. A visitor picks a city, sees the movies
running there, picks a show, picks seats on a seat map and pays. The booking is saved in
the database and the visitor gets a ticket with a booking id. The visitor can open
"My Bookings" to see the ticket again or to cancel it. After the film, the visitor can
write a review with a rating from 1 to 10. The box office can see the bookings of a show,
and the manager can read revenue and occupancy reports.

## What is special about it

- **One seat is sold only once.** A unique key in the database and one transaction in a
  stored procedure stop a double booking, even if two people click the same seat.
- **The seat map is live.** It refreshes every 5 seconds, so a seat booked on one phone
  turns occupied on every other device.
- **Seat prices follow the row.** Premium rows cost more, Normal rows cost less, and a
  small convenience fee is added to each ticket.
- **Every seat change is logged** by a database trigger.
- **Shared local academic stack.** On a laptop, the website and Java console/API use the
  same local MySQL database through the Java API.

## Contributors

| # | Name | Roll number |
|---|---|---|
| 1 | Devansh | 2510991468 |
| 2 | Ruhaan | 2510990135 |
| 3 | Bhavesh | 2510990436 |
| 4 | Keshav Gupta | 2510990405 |

B.E. CSE, Semester III, Batch 2025 — Department of Computer Science and Engineering,
Chitkara University Institute of Engineering and Technology, Chitkara University, Punjab.

All four members worked on all three subjects: database design, Java code, website code,
testing and reports.

## Technology used

| Layer | Technology | Version |
|---|---|---|
| Website | React, React Router, Tailwind CSS, Vite | React 19, Router 7, Tailwind 4 |
| Website tests | Jest, React Testing Library | 30 |
| Java | Java, JDBC, Collections, Threads, Streams | Java 17 LTS |
| Java API | Small HTTP server with JSON | port 8080 |
| Database | MySQL (InnoDB, `utf8mb4`) | 8.0.46 |
| Tools | Git, GitHub, Node.js 24, npm 11, MySQL client | — |

## How the parts work together

```
                    VISITOR (web browser)
                             |
                             | picks a city, a movie, a show, the seats and pays
                             v
            +-------------------------------+
            | REACT WEBSITE                 |   Front End part  (25CSE0203)
            | Project-1-main/               |
            | shows the pages, sends JSON   |
            +---------------+---------------+
                            |  HTTP request: /api/...
                            v
            +-------------------------------+
            | JAVA API (local academic run) |   Java part  (25CSE0202)
            | java-app/                     |
            | checks the rules, saves data  |
            +---------------+---------------+
                            |  JDBC + SQL
                            v
            +-------------------------------+
            | MYSQL DATABASE                |   DBMS part  (24CSE0209)
            | database/  noirbox_db         |
            | 12 tables, 3 views,           |
            | 3 triggers, 8 routines        |
            +-------------------------------+
```

One booking, in four steps:

1. The visitor picks the seats. The website sends `POST /api/bookings`.
2. The Java API checks the request and starts one transaction.
3. The API calls `sp_book_ticket`. The database locks the show, saves the booking and
the seats, and commits.
4. The website shows the ticket. If a seat is already taken, the database rolls back and
the API answers HTTP 409, so the website asks for other seats.

## Folders

```
noirbox_proj/
├── Project-1-main/   React website                   -> 25CSE0203
├── java-app/         Java console program + REST API  -> 25CSE0202
├── database/         MySQL schema, data, procedures   -> 24CSE0209
├── docs/             three reports, PDFs, screenshots
├── hosted/           production build of the live site
└── noirbox_basic/    small console Java version (practice)
```

## How to run

Open the folder `D:\noirbox_proj` in VS Code and press `` Ctrl+` `` for the terminal. It opens in
PowerShell, so the commands below follow that shell.

**1. Database, run once.** This rebuilds the database from scratch. MySQL is not on the
PATH, so use the full path of the client. PowerShell does not accept `<`, so use `SOURCE`.

```powershell
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p -e "SOURCE D:/noirbox_proj/database/01_schema.sql"
```

Run the same line for `02_triggers.sql`, then `03_sample_data.sql`, then
`04_procedures_functions.sql`. Type your MySQL password when it asks.

**2. Java API.** This window stays open, because the API is a server. It listens on port
8080.

```powershell
cd D:\noirbox_proj\java-app
.\serve.bat
```

The API answers on <http://localhost:8080/api/health>.

**3. Website.** Press `+` in the terminal panel to open a second terminal, then run:

```powershell
cd D:\noirbox_proj
npm run dev
```

Open <http://localhost:5173>. To stop a server, click its terminal and press `Ctrl+C`.

**Java console program and tests**

```powershell
cd D:\noirbox_proj\java-app
.\run.bat
.\run-tests.bat
```

**Website tests**

```powershell
cd D:\noirbox_proj
npm test
```

The database login for Java is in `java-app\config\db.properties`. Change the user and the
password there if they differ from your MySQL. In Git Bash, use `./serve.bat` instead of
`.\serve.bat`.

**If the site shows no films**

The page is empty when the sample data is missing. The API still answers, so this is easy
to miss. Run the four SQL files again in the order above. To check, open MySQL and run
`SELECT COUNT(*) FROM noirbox_db.movie;` — the answer must be 12.

The API window prints `NOIRBOX API is running` and then waits. That is normal: it is a
server and it runs until you press `Ctrl+C` in its window.

---

# Part 2 — Database Management System (24CSE0209)

**Folder:** `database/` · **Report:** `docs/DBMS_Report.pdf`

## Case study

A cinema chain runs theatres in several cities. Each theatre has screens and runs many
movies. A movie runs in many theatres. A **show** is one movie in one theatre on one date
and time. A customer books one or more seats of a show and pays one amount. A customer
may review a movie once, and other customers mark a review helpful.

Users: **customer** (browse, book, cancel, review), **box office staff** (see and cancel
bookings of a show), **manager** (revenue and occupancy reports) and **database
administrator** (users, rights, audit log).

## Tables and rules

The schema has **12 tables, 3 views and 6 indexes**.

| Table | What it stores |
|---|---|
| `city` | city name and state |
| `theatre` | theatre name, address, screens |
| `movie` | title, language, certificate, duration, release date, status, poster, base price |
| `movie_genre` | genres of a movie |
| `movie_cast` | actor name and role |
| `movie_show` | one screening: date, time, format, price, seats left |
| `app_user` | customer name, email, phone, city |
| `booking` | one purchase: user, show, time, amount, payment method, status |
| `booking_seat` | one seat of one booking with its price |
| `review` | rating 1–5, comment, helpful votes |
| `review_tag` | tags of a review |
| `audit_log` | who changed what and when |

Rules: primary keys, foreign keys with `ON DELETE CASCADE` or `RESTRICT`, `UNIQUE`
(email, movie slug, show + seat), `NOT NULL`, `CHECK` (rating 1–5, price above zero) and
`DEFAULT`. The unique key `uq_seat_per_show` on `(show_id, seat_no)` is the rule that
stops double booking.

The three views are `v_show_details`, `v_movie_rating` and `v_booking_summary`. The six
indexes cover the queries the site runs most. The tables are in **BCNF**: each table keeps
one subject and no value is copied from another table. The report has the E-R diagram,
the relational schema and the step-by-step normalization (1NF to BCNF).

## Use cases

`database/05_use_cases.sql` holds **17 use cases**. The report shows the real output of
each one as a screenshot.

| # | Use case | SQL concept |
|---|---|---|
| UC1 | Movies that are showing | `SELECT`, `WHERE`, `ORDER BY` |
| UC2 | Shows of one movie in a city on a date | joins |
| UC3 | Booked seats and seat price | join, function |
| UC4 | Book a ticket | procedure, transaction |
| UC5 | Cancel a booking | procedure, `UPDATE` |
| UC6 | Average rating and recommend % | `AVG`, `GROUP BY` |
| UC7 | Revenue per theatre | join, `SUM`, `HAVING` |
| UC8 | Movies above the average rating | sub-query |
| UC9 | Customers who booked or reviewed | `UNION` |
| UC10 | Shows with no booking | `NOT EXISTS` |
| UC11 | Views and their output | views |
| UC12 | One booking with all its seats | join, `GROUP_CONCAT` |
| UC13 | Manual transaction with `COMMIT` / `ROLLBACK` | transactions |
| UC14 | Report with a cursor | cursor, `LOOP`, handler |
| UC15 | Limited database user | `CREATE USER`, `GRANT`, `REVOKE` |
| UC16 | Trigger evidence | triggers, audit log |
| UC17 | Index check | `EXPLAIN` |

## Stored programs

Four functions: `fn_seat_category`, `fn_seat_price`, `fn_recommend_percent`,
`fn_loyalty_points`. Four procedures: `sp_book_ticket`, `sp_cancel_booking`,
`sp_theatre_report`, `sp_movie_show_report`. Three triggers: two keep
`seats_available` and the audit log in step, one checks a review before it is saved.
The programs use `DECLARE ... HANDLER`, `SIGNAL`, cursors with `LOOP`, `IF` / `ELSEIF`
and `WHILE`.

`sp_book_ticket` runs one transaction: it locks the show row with `SELECT ... FOR UPDATE`,
inserts the booking and the seats, updates the seat count and commits. If any seat is
taken, it rolls back, so nothing is half-saved.

## Mapping to the course outcomes

| CLO | Topic | Where it is shown |
|---|---|---|
| CLO01 | DBMS basics, keys, E-R model | report sections 1–3, Part 2 case study |
| CLO02 | SQL, joins, sub-queries, set operations, views, DCL | UC1–UC3, UC6–UC12, UC15, UC17 |
| — | DCL and physical storage | `database/DBMS_DEMO_COMMANDS.md` steps 7, 17, 18 |
| CLO03 | Dependencies and normalization | report section 5, "Tables and rules" above |
| CLO04 | Procedures, functions, cursors, triggers | UC4, UC5, UC14, UC16, "Stored programs" |
| CLO05 | Transactions, concurrency, indexing | UC13, UC17, `sp_book_ticket` |
| CLO06 | Build and use the database | `01_schema.sql` to `05_use_cases.sql` |

## How to build the database

Run the four SQL files in the order in Part 1. The order matters: the triggers must
exist before the sample data. `01_schema.sql` drops and rebuilds `noirbox_db`. The
sample data loads **12 movies, 309 shows for three days, 3 bookings and 6 seats**.

`database/DBMS_DEMO_COMMANDS.md` has the 18 commands to show the teacher, in order: the
tables, the views, the triggers, the routines, where the files are stored on the disk,
one real booking, the duplicate-seat error, the cancel, a rollback, `EXPLAIN`, the
grants and a backup.

---

# Part 3 — Programming in Java (25CSE0202)

**Folder:** `java-app/` · **Report:** `docs/Java_Report.pdf`

## Problem and objectives

A browser alone cannot keep bookings safe, so the project needs a server side. The Java
part is that server side. It reads and writes all data through JDBC, applies the business
rules and gives the website a REST API. It also runs as a console menu without the
website.

Objectives: apply object-oriented design, use the Collections Framework, use JDBC,
use threads, use lambda expressions and streams, and test the main rules.

## Use cases

| # | Use case | What happens |
|---|---|---|
| J1 | Log in | the user enters an email; the program finds or creates the customer |
| J2 | Browse movies | the program prints the catalogue with rating and languages |
| J3 | Choose a show | the program asks for movie, city and date and lists the shows |
| J4 | Seat map | the program prints the seats, the free seats and the row prices |
| J5 | Book seats | seats are checked, the total is computed, `sp_book_ticket` saves the booking |
| J6 | My bookings | the program prints the bookings of the logged-in email |
| J7 | Cancel a booking | `sp_cancel_booking` cancels it and frees the seats |
| J8 | Reports | revenue per theatre, seats sold per show, top-rated movies |
| J9 | Concurrency test | many threads try to book the same seat; only one wins |
| J10 | REST API | the website uses the same rules over HTTP and JSON |

## Packages

| Package | Classes | Job |
|---|---|---|
| `noirbox.model` | `Movie`, `Show`, `Booking`, `City`, `Review`, `User` | data objects |
| `noirbox.dao` | `MovieDAO`, `ShowDAO`, `BookingDAO`, `CityDAO`, `ReviewDAO` | all SQL |
| `noirbox.db` | `DBConnection`, `JdbcHelper`, `DataAccessException` | connection and helpers |
| `noirbox.service` | `BookingService`, `ReportService`, `StoredProcedureService` | business rules |
| `noirbox.exception` | `BookingException`, `SeatUnavailableException` | custom exceptions |
| `noirbox.api` | `ApiMain`, `ApiServer`, `Json` | HTTP server, routing, JSON |
| `noirbox.concurrent` | `SeatBookingSimulator` | threads on one seat |
| `noirbox.util` | `InputUtil` | safe console input |
| `noirbox` | `Main` | console menu |

The layers only talk downwards: `Main` and `ApiServer` call services, services call DAOs,
DAOs use the helpers, and only `DBConnection` knows the database URL. This is why the
console menu and the website share the same service classes.

## Java concepts used

| Concept | Where it is used |
|---|---|
| Classes, objects, constructors, encapsulation | every class in `model/` |
| Inheritance and abstraction | the exception classes |
| Interfaces and polymorphism | `Runnable` in the simulator |
| Collections and generics | `ArrayList`, `HashMap`, `TreeMap`, `Comparator`, `List<Movie>` |
| Exceptions | try-with-resources, multi-catch, custom checked exceptions |
| JDBC | `PreparedStatement`, `CallableStatement`, `ResultSet` |
| Threads | `ExecutorService` and `synchronized` in `SeatBookingSimulator` |
| Lambda and streams | `filter`, `map`, `sorted`, `collect` in `ReportService` and `ApiServer` |

## Testing

`java-app/test/noirbox/test/NoirboxTests.java` is a small suite with no external library.
It checks seat validation, seat price rules, the JSON writer, the custom exceptions, the
booking total and the input checks. Result on 13 Dec 2026: **26 checks passed, 0 failed**.

The program also handles real failures: a seat already booked, a wrong show id, a wrong
email, a database that is down, and a bad number typed at the console. Each one prints a
clear message instead of a stack trace.

## Mapping to the course outcomes

| CLO | Topic | Where it is shown |
|---|---|---|
| CLO01 | OOP, strings, exception handling | `model/`, `exception/`, `InputUtil` |
| CLO02 | Collections Framework | `dao/`, `ReportService` with `TreeMap` and `Comparator` |
| CLO03 | Multithreading | `concurrent/SeatBookingSimulator`, `ApiServer` thread pool |
| CLO04 | JDBC, lambda, streams, generics | `db/`, `dao/`, `service/`, `api/Json` |
| CLO05 | Integrate, test, document | the whole `java-app/`, test suite, report |

## How to run

```bat
cd java-app
run.bat            :: compile and start the console menu
serve.bat          :: compile and start the REST API on http://localhost:8080/api
run-tests.bat      :: compile and run the test suite
```

The database must exist first. The database URL, user and password are read from
`java-app/config/db.properties`. You need Java 17 and the MySQL connector jar in
`java-app/lib/`.

---

# Part 4 — Front End Engineering-II (25CSE0203)

**Folder:** `Project-1-main/` · **Report:** `docs/FEE_Report.pdf`

## The website

The website is a single-page React application with a dark cinema theme: gold accents,
serif headings, poster cards and a seat map drawn with CSS grid. It works on a phone, a
tablet and a desktop.

## Pages

The site has **8 pages**, and the visitor moves through them in this order:

| Page | File | What the visitor does there |
|---|---|---|
| Home | `src/pages/Home.jsx` | sees the hero, now-showing movies and the city picker |
| Movies | `src/pages/Movies.jsx` | searches, filters and sorts the catalogue |
| Movie details | `src/pages/MovieDetails.jsx` | reads the story, cast and reviews, writes a review |
| Showtimes | `src/pages/Showtimes.jsx` | picks a date, a theatre and a show time |
| Seat selection | `src/pages/SeatSelection.jsx` | picks seats and sees the bill |
| Checkout | `src/pages/Checkout.jsx` | enters details, picks a payment method, pays |
| Confirmation | `src/pages/Confirmation.jsx` | sees the ticket with the booking id |
| My bookings | `src/pages/MyBookings.jsx` | finds a booking by email, opens or cancels it |

The shared components are in `src/components/`: `Navbar`, `Footer`, `Layout`,
`MovieCard`, `MovieGrid`, `ShowtimeCard`, `TheatreCard`, `SeatMap`, `BookingSummary`,
`LoginModal`, `EmptyState`, `Button`, `TicketGraphic` and the review components.

## Routing, state and API

- **Routing:** `src/App.jsx` uses `react-router-dom` v7. All pages sit inside one
  `Layout`, so the top bar does not reload. Each page is loaded with `React.lazy` and
  `Suspense`, so the browser downloads only the page it needs. An unknown URL goes home.
- **State:** `src/context/AppContext.jsx` keeps the selected city, the logged-in email and
  the bookings. Every page reads it through `useApp()`. Each page also keeps its own state
  for forms and filters. `src/utils/storage.js` keeps the city and email in
  `localStorage`.
- **API:** `src/api.js` is the only place that talks to the server. It adds the base URL,
  turns a failed request into a readable error and returns JSON. Every page shows four
  states: loading, success, empty and error with a retry button. `src/hooks/usePolling.js`
  refreshes the seat map every 5 seconds.

The API has 15 endpoints: health, cities, movies, one movie, reviews, shows, one show,
seats, create booking, my bookings, one booking, cancel booking, write review, vote a
review helpful, delete own review. If two visitors pick the same seat, the second one gets
HTTP 409 and the page asks for other seats.

## Forms, search, filter and sort

- Checkout uses controlled inputs and checks them before it sends anything: the visitor
  must be logged in, a UPI id must contain `@`, and a card number must have 16 digits.
  A wrong value shows a red message and no request is sent.
- The review form checks the rating (1 to 5) and the comment length.
- The Movies page has a search box, three filters (genre, language, rating) and a sort
  menu. The filter runs inside `useMemo`, so typing does not re-sort the whole list.

## Testing and deployment

- **Tests:** `src/__tests__/` uses Jest and React Testing Library. Three suites, 20 tests.
  Run with `npm test`.
- **Performance:** lazy loading per page, `useMemo` for filtered lists and totals,
  `useCallback` for handlers, and images with a fixed size so the page does not jump.
- **Deployment:** the Freebuff hosted version uses `hosted/worker.js` with Cloudflare
  Workers and D1. It is a separate hosted backend from the Java/JDBC/MySQL academic stack.
  `vercel.json` configures Vercel to build and serve the React frontend, proxy `/api/*` to
  the current hosted API, and route page URLs to the SPA. The frontend is on Vercel while
  the production API and database remain on the configured hosted service. Local
  development defaults to the Java API on port 8080. The current Vercel production build
  was uploaded from the CLI. Vercel could not connect this project to the GitHub repository,
  so future GitHub pushes will need a manual Vercel deploy until that integration is linked.

## Mapping to the evaluation criteria

| Criterion | Marks | Where it is shown |
|---|---|---|
| UI design, responsive styling, core JavaScript | 8 | `src/pages/`, `src/components/`, Tailwind, ES6 modules, `async/await` |
| React architecture, components, routing, state | 10 | `App.jsx`, `AppContext.jsx`, hooks, controlled forms |
| REST API integration and async work | 5 | `api.js`, the four states, `usePolling` |
| Testing, code quality, GitHub, deployment | 7 | `src/__tests__/`, folder structure, commits, live URL |
| Individual technical viva and contribution | 5 | each member explains their own pages and API calls |

## How to run

```bash
npm run dev                              # website on http://localhost:5173
cd Project-1-main && npm test           # 20 tests
cd Project-1-main && npm run build      # production build
```

The Java API must run on port 8080 for the site to show live data.

---

