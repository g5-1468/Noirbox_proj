---
subject: Programming in Java
title: Noirbox – Online Movie Ticket Booking
group: Group G5
members: Bhavesh (2510990436); Keshav Gupta (2510990405); Devansh (2510991468); Ruhaan (2510990135)
---

# Abstract

Noirbox has a website, a Java program and a MySQL database, and the Java program is the
layer in the middle. It takes a request from the browser or from the console menu, applies
the rules and writes the result to MySQL through JDBC.

Its hard problem is the same seat twice. Two customers can ask for seat C1 within the same
second, and the program must either save both bookings completely or save neither. A booking
therefore runs in one transaction: the program locks the screening row, asks a database
function for the price of each seat, writes the booking and its seats, and commits. If a seat
turns out to be sold, the whole transaction rolls back. The console menu and the REST server
call the same service classes, so the rule exists once.

The program has eight packages and fifteen endpoints, with twenty-six automated checks over
seat validation, the JSON writer and the custom exceptions. In the evaluation the console
listed twelve films and drew the 136 seat map with two seats marked booked, and three threads
that asked for one seat produced exactly one success. The API answered 201 with the new
booking, 409 for the repeat and 200 for the cancellation, and the seat counter returned to
its first value. We did not test heavy traffic or a real payment gateway.

# 1. Introduction

## 1.1 Background

A cinema booking needs a program that a browser cannot provide on its own. The browser can
draw a seat map, but it cannot lock a row in a database, cannot guarantee that two customers
do not receive the same seat, and cannot keep the data after the tab closes. The project
therefore has a server side, and the Java program is that server side.

## 1.2 Two ways into one program

The program starts in two ways. `noirbox.Main` runs a console menu with ten options, which
is the form used in the laboratory. `noirbox.api.ApiMain` starts a small HTTP server on port
8080, and the React website calls that server. Both entry points call the same service
classes, so a booking made in the console and a booking made on the website follow the same
code. Figure 1 shows the three layers of the project.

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

Caption: The Java program is the middle layer, and both the website and the console use it.

## 1.3 Project scope

This report covers the Java program: the packages, the data access, the business rules, the
threads, the HTTP server and the tests. The database schema is described in the database
report and the pages are described in the website report. The program reads the database
address, the user and the password from `java-app/config/db.properties`, so the same build
runs on another machine by changing one file.

## 1.4 Project objectives

The first objective is a program in which every rule exists once. A second objective is a
booking that is safe when two customers compete for one seat. A third objective is a server
that the website can call without knowing anything about SQL.

### 1.4.1 One set of rules

The seat price, the convenience fee, the seat validation and the cancellation rules live in
the service layer. The console menu does not compute a total, and the HTTP server does not
write SQL. A page asks for a booking, and the service decides whether the booking is
allowed. When a rule changes, one method changes.

### 1.4.2 A booking that cannot half-happen

A booking touches two tables. The program opens one connection, turns off the automatic
commit, locks the screening row and writes the booking and the seats. If the second insert
fails, the rollback removes the first one, so a customer can never be charged for a seat
that was not saved. The same protection exists in the database, because the seat table has a
unique key on the screening and the seat number.

### 1.4.3 A server the website can use

The website needs the catalogue, the screenings, the booked seats, the bookings of one
customer, the reviews and the reports. The program exposes each of these as a JSON endpoint
with a status code that says what happened: 200 for a result, 201 for a new booking, 409 for
a seat that is already sold, 400 for a bad request and 500 for a database failure.

## 1.5 Significance of the project

### 1.5.1 Layered design

The program is divided into packages that only call the package below them. The menu and the
HTTP server sit at the top, the services below them, the data access classes below the
services, and the connection helper at the bottom. A reader can follow one request from the
menu to the SQL without reading the whole program, and a change in the database address
touches one class.

### 1.5.2 Engineering significance

The program makes correctness measurable. A booking is a row, a refusal is a status code,
and a race is a test that ends with one success and two failures. The project therefore uses
three kinds of evidence: the console output of each menu option, the automated checks, and
the HTTP responses of the API. Section 4 presents all three.

# 2. Problem Definition and Requirements

## 2.1 Problem statement

Build a Java application that stores cinema bookings in a MySQL database, presents the same
operations through a console menu and through an HTTP API, never sells the same seat twice,
and reports failures in a way that a user can understand.

## 2.2 Functional requirements

The program must log a customer in by email and create the customer on first use. It must
list the film catalogue, the screenings of a film on a date and the seats of a screening
with the price of each seat. It must create a booking of one or more seats, list the bookings
of one customer and cancel a booking. It must save a review and a helpful vote. It must
produce a revenue report, a report of the tickets sold per screening and a list of the
highest rated films, and it must export a report to a CSV file. It must also run a
concurrency test and two cursor reports that the database provides.

## 2.3 Quality requirements

A wrong input must produce a message, not a stack trace. A taken seat must produce a clear
refusal and no partial booking. A database that is down must produce a message and the menu
must stay open. Every SQL statement that carries a value must use a prepared statement. The
program must start with a single command and must not need an application server. The code
must compile with no warnings from the standard compiler and must run on Java 17.

## 2.4 Software and hardware requirements

The program needs the Java Development Kit 17, the MySQL Connector/J driver and a running
MySQL 8 server. The driver is supplied in `java-app/lib/`, so no download is needed. The
project provides `run.bat` and `serve.bat` for Windows and their shell versions, and each
script compiles the sources into `out/` and starts one entry point. The evaluation used
Windows 11 with 8 GB of memory and MySQL 8.0.46 on the same machine. The program uses about
40 MB of memory at run time, and the project states no other minimum.

## 2.5 Data sets and test conditions

The program works on the sample data of the database: six cities, ten theatres, twelve
films, 309 screenings for three dates, five customers and three bookings with six seats. The
evaluation logged in as the first customer, used screening 1 at PVR Luxe Palladium, and
booked seats through the console and through the API. The API test created a booking, sent a
second request for the same seat and cancelled the first booking, so the database returned
to its first state. The console output and the HTTP responses in section 4 are the output of
that run.

# 3. Proposed Design and Methodology

## 3.1 Layer structure

The program has four layers. The entry points read the input, the services hold the rules,
the data access classes hold the SQL, and the connection helper knows the database address.
Figure 2 shows the layers and what each one may call.

```
  Main (console menu)                 ApiServer (HTTP, port 8080)
            \                                 /
             v                               v
   service/   BookingService . ReportService . StoredProcedureService
                              |
                              v
   dao/       MovieDAO . ShowDAO . BookingDAO . ReviewDAO . CityDAO
                              |
                              v
   db/        JdbcHelper . DBConnection . DataAccessException
                              |
                              v
                     MySQL database noirbox_db
```

Caption: The four layers of the program; a layer only calls the layer below it.

The rule behind the picture is simple. The menu and the HTTP server may call a service and
may run a read-only query, but they never write SQL. A service may call a data access class
but never builds JSON. A data access class may use the connection helper but never commits a
transaction that another class started.

## 3.2 Packages and classes

Table 1 lists the eight packages with the work of each one. The program has twenty-five
classes in total and no third-party library except the MySQL driver.

| Package | Classes | Work |
|---|---|---|
| `noirbox` | `Main` | the console menu, one method per option |
| `noirbox.model` | `Movie`, `Show`, `Booking`, `City`, `Review`, `User` | data objects with private fields |
| `noirbox.dao` | `MovieDAO`, `ShowDAO`, `BookingDAO`, `ReviewDAO`, `CityDAO` | every SQL statement |
| `noirbox.db` | `DBConnection`, `JdbcHelper`, `DataAccessException` | the connection and the query helpers |
| `noirbox.service` | `BookingService`, `ReportService`, `StoredProcedureService` | the business rules |
| `noirbox.api` | `ApiMain`, `ApiServer`, `Json` | the HTTP server, the routes and the JSON writer |
| `noirbox.concurrent` | `SeatBookingSimulator` | three threads on one seat |
| `noirbox.exception` | `BookingException`, `SeatUnavailableException` | the refusal types |
| `noirbox.util` | `InputUtil` | validated console input |

Caption: The packages of the Java program and the work of each one.

## 3.3 Flow of a booking

Figure 3 shows the calls of one booking from the console to the database. The service opens
the transaction, locks the row, reads the prices and inserts the rows; the data access class
provides the statements but never decides when to commit.

```
Main.bookTicket()
  -> InputUtil.readSeats("H5,H6")                  validate the seat text
  -> BookingService.bookTicket(user, show, seats, method)
       connection = DBConnection.getConnection()
       connection.setAutoCommit(false)             transaction starts
       SELECT seats_available ... FOR UPDATE       lock the screening row
       SELECT fn_seat_price(show, seat)            price from the database
       INSERT INTO booking (...)                   one row
       INSERT INTO booking_seat (...)              one row per seat
       connection.commit()                         or rollback on any error
  -> console prints the booking id, the seats and the total
```

Caption: The call sequence of one booking, with the transaction boundary in the middle.

## 3.4 Data access with JDBC

Every query is a `PreparedStatement` with question marks, and the values arrive as
parameters. `JdbcHelper` wraps the repeated part: it runs a query, maps each row with a
lambda and returns a `List<T>`. The mapper is the functional interface `RowMapper<T>`, so a
data access class writes `resultSet -> new Movie(...)` instead of a loop. The helper also
closes the statement and the result set through try-with-resources, so a failure does not
leak a connection.

The queries that change data run inside a transaction that the service owns. `BookingDAO`
accepts the open connection as a parameter for that reason, which keeps the transaction in
one place and the SQL in another.

## 3.5 Transactions and concurrency

`BookingService` is the class that owns the transaction. It checks the input, checks the
booked seats, locks the screening row, reads the price of each seat, inserts the booking,
inserts the seats and commits. The `catch` block rolls back and rethrows a
`SeatUnavailableException` when the database reports a duplicate seat. The exception is
checked, so the caller must decide what to tell the user.

Isolation comes from the row lock. The second request waits on the same screening row until
the first transaction ends, then reads the new count and the new seats. If two requests
arrive for the same seat in spite of the lock, the unique key of the database rejects the
second insert and the rollback removes its booking row.

## 3.6 Threads and the race test

`SeatBookingSimulator` starts a fixed pool of three threads. Each thread asks a shared
object to reserve seat A1, and the reserve method is `synchronized`, so the threads run it
one at a time. The first thread receives the seat, the other two receive a message that the
seat is taken, and the program prints the result of each thread and the final list of booked
seats. The same behaviour is protected a second time in SQL, so a program that bypasses the
synchronised method still cannot sell the seat twice.

## 3.7 Collections, lambdas, streams and generics

Table 2 maps the topics of the syllabus to the place where the program uses them. The table
is also the answer to the question "where did you use this concept".

| Concept | Where it is used |
|---|---|
| Classes, objects, constructors, encapsulation | the six classes in `model/` |
| Inheritance and abstract types | `SeatUnavailableException extends BookingException` |
| Interfaces and polymorphism | `RowMapper<T>` and `Runnable` in the simulator |
| Collections and generics | `List<Movie>`, `Map<String, Long>`, `Set<String>` of booked seats |
| Comparator | `Comparator.comparingDouble(...).reversed()` in the reports |
| Exceptions | checked `BookingException`, unchecked `DataAccessException` |
| JDBC | `DriverManager`, `PreparedStatement`, `ResultSet`, `CallableStatement` |
| Threads and synchronization | `ExecutorService`, `synchronized` in the simulator |
| Lambda expressions | `resultSet -> resultSet.getString("seat_no")` |
| Stream API | `filter`, `map`, `sorted`, `collect(groupingBy(...))` in the reports |
| File handling | CSV export with `BufferedWriter` |

Caption: The Java topics and the place where the program uses each one.

## 3.8 The REST API

`ApiServer` uses the `HttpServer` class of the JDK. It reads the path, splits it into parts,
reads the query string or the form body, calls a service and writes JSON with the `Json`
class. Fifteen endpoints serve the website, listed in Table 3.

| Method and path | Work |
|---|---|
| `GET /api/health` | reports that the server and the database are ready |
| `GET /api/cities` | the city list |
| `GET /api/movies` | the catalogue, with an optional status filter |
| `GET /api/movies/{slug}` | one film with its genres and cast |
| `GET /api/movies/{slug}/reviews` | the reviews of one film |
| `GET /api/shows?movieId=&date=&city=` | the screenings of a film on a date |
| `GET /api/shows/{id}` | one screening |
| `GET /api/shows/{id}/seats` | the booked seats and the three prices |
| `POST /api/bookings` | creates a booking |
| `GET /api/bookings?email=` | the bookings of one customer |
| `GET /api/bookings/{id}` | one booking with its seats |
| `POST /api/bookings/{id}/cancel` | cancels a booking |
| `POST /api/reviews` | saves a review |
| `POST /api/reviews/{id}/vote` | adds a helpful vote |
| `DELETE /api/reviews/{id}?email=` | deletes the review of its author |

Caption: The fifteen endpoints of the REST API.

## 3.9 Error handling

Each exception type maps to one status code and one message. A `SeatUnavailableException`
becomes HTTP 409, a `BookingException` becomes HTTP 400, a `NumberFormatException` becomes
HTTP 400 for a path such as `/shows/abc`, and a `DataAccessException` becomes HTTP 500. The
console catches the same types and prints a short message with the same wording, so the two
interfaces report a failure in the same way.

## 3.10 Testing method

The test suite in `java-app/test/` needs no external library. It calls the classes directly
and prints `PASS` or `FAIL` for each check, and the program exits with code 1 when a check
fails, so the result is visible in the terminal and usable by a script. The checks cover the
seat text rules, the price multiplier, the booking total, the JSON writer, the custom
exceptions and the input validation.

## 3.11 Evaluation method

We loaded the database, compiled the sources, and ran the console menu with a saved script
of inputs so the output of each option could be recorded. We started the HTTP server and
called the endpoints with curl: health, the screening list, the seat map, a booking, a
repeated booking for the same seat and the cancellation. We read the seat counter in MySQL
before and after the API run to confirm that the cancellation released the seats. Finally we
ran the test suite and recorded its result.

# 4. Results

## 4.1 Program start and menu

The program printed the banner, connected to `noirbox_db` and asked for an email address.
The login created no new customer, because the address was already in the sample data, and
the menu appeared with the ten options. The greeting names the customer, which confirms that
the login query returned the right row.

```
=====================================================
   NOIRBOX - Online Movie Ticket Booking System
   Java + JDBC + MySQL project (Semester III)
=====================================================
Connected to database: noirbox_db

--- Login (email only, like the demo login in the UI) ---
Email:
Welcome, Aarav Sharma!

--------------------- MENU ---------------------
 1. Browse movies              6. Cancel a booking
 2. View shows of a movie      7. Write a review
 3. Seat map and prices        8. Reports and CSV export
 4. Book a ticket              9. Concurrency demo (threads)
 5. My bookings               10. Stored procedure reports (DBMS)
 0. Exit
-----------------------------------------------
Choose an option:
```

Caption: The console menu after the login.

## 4.2 The film catalogue

Option 1 offers four ways to read the catalogue. The first one printed twelve films, each
with the certificate, the duration, the audience rating, the genres and the status. The
rating and the genre list come from the database, not from the console code, which shows
that the joins of the data access class return the whole object.

```
1. All movies   2. Now showing   3. Coming soon   4. Search by title
Choice:
  [1] Spider-Man: Brand New Day (UA 13+, 130 min) rating 8.4 | Action, Adventure | now-showing
  [2] The Odyssey (UA 16+, 173 min) rating 8.1 | Action, Adventure, Fantasy | now-showing
  [3] Barbie (PG-13, 114 min) rating 7.9 | Adventure, Comedy, Fantasy | now-showing
  [7] Jurassic World Rebirth (PG-13, 134 min) rating 7.1 | Action, Adventure, Sci-Fi, Thriller
  [8] Toy Story 5 (U, 102 min) rating 8.0 | Adventure, Animation, Comedy, Family | now-showing
  [11] Dune: Part Three (TBA, 165 min) rating 0.0 | Adventure, Drama, Sci-Fi | coming-soon
  [12] Avengers: Doomsday (UA 13+, 150 min) rating 0.0 | Action, Sci-Fi | coming-soon
```

Caption: The catalogue printed by option 1, with the audience rating from the database.

## 4.3 Seat map and prices

Option 3 reads one screening and prints the seat map. Row A had two booked seats and the
other rows were free, so the map showed 134 seats left out of 136. The program reads the
booked seat numbers as a `Set<String>` and marks each row from that set, which is why the
two crosses appear exactly at A1 and A2.

```
Show 1   | Mortal Kombat II | PVR Luxe Palladium (Mumbai) | 2026-12-13 19:30 | 2D | Rs.220
Booked seats : [A1, A2]
Seats left   : 134 of 136

Seat map (X = booked):
  A  X  X  .  .  .  .  .  .  .  .  .  .
  B  .  .  .  .  .  .  .  .  .  .  .  .
  C  .  .  .  .  .  .  .  .  .  .  .  .  .  .
  D  .  .  .  .  .  .  .  .  .  .  .  .  .  .
  G  .  .  .  .  .  .  .  .  .  .  .  .  .  .
  J  .  .  .  .  .  .  .  .  .  .  .  .  .  .
```

Caption: The seat map of screening 1, with the booked seats marked from a set of identifiers.

## 4.4 My bookings

Option 5 lists the bookings of the logged-in address with the film, the date and the time,
the seats and the amount. The two rows below belong to the same customer, and each one lists
its seats in a single line, so the ticket can be read without opening a second table.

```
Bookings of Aarav Sharma:
  Booking 1 | Mortal Kombat II | 2026-12-13 19:30 | seats A1,A2    | Rs.738 | CONFIRMED
  Booking 3 | Mortal Kombat II | 2026-12-15 19:30 | seats G7,G8,G9 | Rs.744 | CONFIRMED
```

Caption: The booking history of one customer.

## 4.5 The concurrency test

Option 9 starts three threads on one seat. The synchronised method gave the seat to one
thread and refused the other two, and the final list held one seat. The output is the
evidence for the claim that the program never sells a seat twice inside one program.

```
Three users are trying to book seat A1 at the same time...
Aarav -> BOOKED seat A1
Zoya -> seat A1 already taken
Meghna -> seat A1 already taken
Finally booked seats: [A1]
Only ONE booking is possible, so the seat is never sold twice.
```

Caption: Three threads request one seat; exactly one succeeds.

## 4.6 Automated tests

The suite ran twenty-six checks in four groups and every check passed. The groups cover the
seat text, the price rule, the JSON writer and the custom exceptions. The last line is the
one the program prints for a demonstration.

```
-- Custom exceptions --
PASS  a booking error keeps its message
PASS  a booking error is a checked exception
PASS  a seat error keeps its message
PASS  a seat error is a checked exception
PASS  the test list is not empty
=========================
Passed: 26    Failed: 0
RESULT: ALL TESTS PASSED
```

Caption: The end of the test run; all twenty-six checks passed.

## 4.7 The API and the screening list

The health endpoint answered with the name of the database, so the server and the driver are
both ready. The screening endpoint returned one object per screening with the film, the
theatre, the city, the date, the time, the format, the price and the seats left. The seat
endpoint returned the two booked seats and the three prices, which is what the website draws
on the map.

```
GET /api/health
{"status":"ok","database":"noirbox_db"}

GET /api/shows?movieId=spiderman&date=2026-12-15&city=mumbai
[{"id":"36","movieId":"spiderman","title":"Spider-Man: Brand New Day",
  "theatreName":"PVR Luxe Palladium","city":"mumbai","date":"2026-12-15",
  "time":"10:15 AM","format":"2D","price":220,"seatsAvailable":136}, ...]

GET /api/shows/1/seats
{"showId":"1","seatsAvailable":134,"totalSeats":136,
 "booked":["A1","A2"],"price":{"premium":341,"executive":264,"normal":220}}
```

Caption: Three read endpoints of the API with their real answers.

## 4.8 A booking through the API

`POST /api/bookings` with two seats answered HTTP 201 and returned the new identifier, the
film, the theatre, the seats, the subtotal, the fee and the total. The total is the subtotal
plus twenty-eight rupees per seat, and the program calculated it from the price function of
the database.

```
POST /api/bookings  (email, name, showId=1, seats=B5,B6, method=UPI)
{"id":"8","title":"Mortal Kombat II","theatreName":"PVR Luxe Palladium","showId":"1",
 "seats":["B5","B6"],"seatCount":2,"subtotal":682,"convenienceFee":56,"total":738,
 "method":"UPI","status":"CONFIRMED"}
HTTP 201
```

Caption: A booking created through the API, with the identifier and the amount.

## 4.9 A repeated request for the same seat

A second customer asked for seat B5 of the same screening. The service found the seat in the
booked set and answered HTTP 409 with a message, and no booking row was created for that
customer.

```
POST /api/bookings  (email=zoya.m@example.com, showId=1, seats=B5, method=UPI)
{"error":"These seats are already booked: B5"}
HTTP 409
```

Caption: The refusal of a seat that is already sold.

## 4.10 Cancellation

`POST /api/bookings/8/cancel` answered HTTP 200 with the new status. The seat rows were
removed by the service, the database trigger returned the seats to the pool, and the booking
row stayed with the status `CANCELLED`, so the history of the customer is intact.

```
POST /api/bookings/8/cancel
{"status":"CANCELLED"}
HTTP 200
```

Caption: The cancellation of the booking created in section 4.8.

## 4.11 The database after the run

A query in MySQL after the cancellation showed six seat rows and 134 free seats on
screening 1, which is the value before the API test. The number of seat rows fell back to
the sample value, so the rollback and the cancellation left no extra rows.

```
mysql> SELECT booking_id, booking_status FROM booking ORDER BY booking_id;
1 CONFIRMED   2 CONFIRMED   3 CONFIRMED

mysql> SELECT seats_available FROM movie_show WHERE show_id = 1;
134

mysql> SELECT COUNT(*) FROM booking_seat;
6
```

Caption: The database after the API run, back to its first state.

## 4.12 Summary of results

Table 4 groups the observations. Every path that the report describes produced the expected
result, and the two failure paths produced the expected refusal instead of a crash.

| Area | Observation | Result |
|---|---|---|
| Console menu and login | ten options, greeting with the customer name | as designed |
| Catalogue and seat map | twelve films, 134 of 136 seats free on screening 1 | as designed |
| Booking history | two bookings with their seats and amounts | as designed |
| Concurrency | three threads, one success and two refusals | as designed |
| Automated checks | twenty-six checks in four groups | 26 passed, 0 failed |
| API booking | HTTP 201 with the identifier and the total | as designed |
| API duplicate | HTTP 409 with the seat name | as designed |
| API cancellation | HTTP 200, seats back, no extra rows | as designed |

Caption: The results of the evaluation, grouped by area.

## 4.13 Limitations

The program authenticates with an email address only, so the identity of a customer is not
proven. Payment is recorded and not charged. The API has no session and no rate limit, so it
is suitable for a demonstration and not for a public service. The concurrency test runs
inside one program, and the two-customer race was shown with two requests in a row rather
than with two overlapping sessions. The CSV export writes one file per report and does not
schedule itself.

## 4.14 Conclusion

The Java program stores every booking in MySQL and keeps the business rules in one service
layer, which both the console menu and the HTTP server use. A booking runs inside one
transaction with a row lock, and the database refuses a second sale of the same seat. The
twenty-six checks pass, the console output of every option matches the design, and the API
answers 201, 409 and 200 for a booking, a duplicate and a cancellation. The program and the
database can therefore be demonstrated together in the viva, and the website can use the same
code through the API.

# References

Program source

Noirbox project team. (2026). Console entry point and menu [Source code]. `java-app/src/noirbox/Main.java`.

Noirbox project team. (2026). Booking and report services [Source code]. `java-app/src/noirbox/service/`.

Noirbox project team. (2026). Data access classes and JDBC helpers [Source code]. `java-app/src/noirbox/dao/`.

Noirbox project team. (2026). HTTP server, routes and JSON writer [Source code]. `java-app/src/noirbox/api/`.

Noirbox project team. (2026). Threaded seat booking simulator [Source code]. `java-app/src/noirbox/concurrent/SeatBookingSimulator.java`.

Noirbox project team. (2026). Console validation helpers [Source code]. `java-app/src/noirbox/util/InputUtil.java`.

Tests and configuration

Noirbox project team. (2026). Test suite without an external library [Test code]. `java-app/test/noirbox/test/NoirboxTests.java`.

Noirbox project team. (2026). Database address and credentials [Configuration]. `java-app/config/db.properties`.

Noirbox project team. (2026). Build and run scripts [Scripts]. `java-app/run.bat`, `java-app/serve.bat`, `java-app/run-tests.bat`.

Figures 3 to 11 show the output of the program on 13 December 2026, on Java 17 with MySQL
8.0.46. Table 4 summarises the same run. The cover follows the Department of Computer
Science and Engineering circular dated 3 November 2026.
