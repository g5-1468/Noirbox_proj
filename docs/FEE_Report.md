---
subject: Front End Engineering-II
title: Noirbox – Online Movie Ticket Booking
supervisor: Dr. Neha Gupta
group: Group G5
members: Bhavesh (2510990436); Keshav Gupta (2510990405); Devansh (2510991468); Ruhaan (2510990135)
---

# Abstract

Noirbox is a cinema booking website. A viewer picks a city, a film, a screening and
a few seats, pays at a demo checkout, and receives a ticket with a booking number that can be
opened again later.

The difficult part is timing. A seat may be free when the viewer opens the map and already
sold when the viewer finishes paying. The React interface keeps the chosen seats in a draft
that lives in the browser, separate from the confirmed booking, and asks the server for the
booked seats of that screening every five seconds. When a seat in the draft has just been
taken, the page removes it and says which one it was, so the rest of the selection survives.

The site has eight pages in one layout. Each page loads lazily, the selected city and the
demo customer sit in a shared context, and every request goes through one small API module.
Twenty checks in three Jest suites cover the price rules and the main components, and all of
them pass. For the evaluation we opened each page against the running API at 1200 by 850
pixels. Screening 1 showed 134 of 136 seats free, the two occupied seats were A1 and A2 from
the database, and an Executive seat cost 264 rupees against the base fare of 220. The
production build also completes. We did not test a real payment gateway, two viewers booking
at the same moment, or navigation with the keyboard only.

# 1. Introduction

## 1.1 Background

Choosing a cinema ticket involves several decisions that depend on one another. A viewer may
know which film to watch but still need to compare the distance, the screening time and the
cost. A family that wants adjacent seats may reject a convenient screening if the only free
seats are in different rows. Noirbox organises these decisions around a screening: the film
says what is playing, the screening says where and when it plays, and a seat number has
meaning only inside that screening.

## 1.2 Where the website sits in the project

The project has three parts. The website shows the pages, a Java program answers its
requests, and a MySQL database stores the rows. The website never talks to the database
directly; it calls the API and receives JSON. Figure 1 shows the three layers.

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

Caption: The website is the first layer; it draws the pages and asks the Java API for data.

## 1.3 Project scope

This report covers the front end: the pages, the router, the state, the API calls, the seat
map, the forms and the tests. The Java program and the database are described in their own
reports. The site works against the local Java API and, in the deployed build, against the
same `/api` paths on the public host, because the API address comes from one environment
variable.

## 1.4 Project objectives

The first objective is to help a viewer find a suitable screening. The catalogue must
separate the films that can be booked from the upcoming ones, and the screening page must
show the date, the theatre and the price before the viewer selects a seat.

### 1.4.1 Make the price predictable

A starting price cannot explain a mixed selection. The viewer needs to see which seats were
chosen, how many tickets they represent and what the fee adds. The same calculation must
supply the map, the summary and the checkout page, so the amount does not change when the
viewer moves between them. At a base fare of 220 rupees, a Normal seat costs 220 and an
Executive seat costs 264; together they cost 484, and two fees of 28 rupees bring the total
to 540. Replacing the Executive seat with a Normal seat lowers the total by 44 rupees.

### 1.4.2 Keep the selection current

The second objective is to handle a change in availability without discarding the whole
booking. If another viewer books C1 while C1 and C2 are selected, the first viewer should
see which seat changed and keep C2. The page must also keep the last usable seat map when a
refresh fails, so a short network interruption does not empty the screen.

### 1.4.3 Make the outcome easy to check

A confirmed booking needs an identifier that the viewer can use later, and a cancelled
ticket must stay recognisable in the history. Together these two outcomes let the viewer
check the state of a reservation after leaving the checkout page.

## 1.5 Significance of the project

### 1.5.1 Feedback during a booking

A blank seat map can mean three different things: the browser is still waiting, the request
failed, or the screening has no free seat. A loading indicator, an error message and a
populated map answer different questions. The shared components give every page the same
four states, and the recovery action depends on which part of the booking is invalid: a
missing UPI identifier is corrected in the form, while a seat conflict sends the viewer back
to the map.

### 1.5.2 Engineering significance

The interface makes correctness visible. A pricing error appears as a wrong total, and a
state error carries the seats of a previous screening into the checkout page. We therefore
used two kinds of evidence: automated tests for the rules that can be repeated, and a browser
run that follows the pages in order and compares the data with the database. Section 4
presents both.

# 2. Problem Definition and Requirements

## 2.1 Problem statement

Build a browser application that lets a viewer choose an available screening and book one or
more seats at a visible price. The application must keep the chosen screening through
checkout, report an invalid selection, and provide a way to review or cancel a confirmed
booking.

## 2.2 Functional requirements

The catalogue must support a search by title and filters for genre, language and rating. A
viewer must be able to inspect a film before choosing a date and a theatre. The seat map must
distinguish free, selected and occupied seats, must stop checkout with an empty selection
and must update the total when the selection changes. A new screening must clear the seats of
the previous one. Checkout needs a customer and a payment method, and a successful request
must show a ticket with the identifier, the film, the venue, the time, the seats and the
amount. The booking history must allow a cancellation of a confirmed reservation.

## 2.3 Quality requirements

A failed refresh must keep the last usable seat map, while a failed first request must say
that the data could not be loaded, so the viewer can tell an error from an empty result. The
layout must work on a phone, a tablet and a desktop. Repeated controls must use the same
labels, and the selection summary must stay in the same place on the page. The first load
must stay small, which requires loading a page only when it is opened and preventing a
repeated API call on every key press.

## 2.4 Software and hardware requirements

The front end needs a browser with JavaScript enabled. Development uses Node.js and npm for
the packages, Vite for the build and the development server, and Jest with React Testing
Library for the tests. The evaluation used Node.js 24 and Google Chrome. The site calls the
Java API on port 8080 for local work and the same-origin `/api` paths in the deployed build.
An ordinary laptop runs the site and the build tools; the project states no minimum
processor speed or memory size.

## 2.5 Data sets and test conditions

The pages read the same data as the other two parts: six cities, ten theatres, twelve films
and 309 screenings, with three bookings of six seats. The demonstration used the city of
Mumbai, the film Spider-Man: Brand New Day and screening 1, which had two seats booked. The
seat map therefore showed 134 free seats, and the two grey seats were the two rows of the
database. The screenshots in section 4 come from the site built from this repository and
served by Vite, with the Java API and MySQL running on the same machine. No mock data was
used.

# 3. Proposed Design and Methodology

## 3.1 Application structure

The site is a single-page application. `App.jsx` defines the routes and places every page
inside one layout, so the navigation bar and the footer stay in place as the viewer moves.
Each page is imported with `React.lazy`, so the browser downloads the code of a page only
when the viewer opens it, and a `Suspense` block shows a loading state while it arrives. An
unknown address goes back to the home page.

## 3.2 Source file structure

Table 1 lists the main files. A page coordinates the data for one screen, a component draws
a control that appears on several screens, and a utility holds a plain function that can be
tested without a browser.

| File or folder | Responsibility |
|---|---|
| `App.jsx` | defines the routes and loads each page module |
| `pages/` | coordinates the eight screens of the booking flow |
| `components/` | draws the film cards, the seat map, the summaries and the ticket |
| `context/AppContext.jsx` | shares the city, the customer and the toast messages |
| `hooks/usePolling.js` | schedules a repeated request with a timer |
| `utils/bookingUtils.js` | builds the rows and calculates the prices and the fee |
| `utils/storage.js` | keeps the city and the email in local storage |
| `api.js` | sends every request and reports a failure in one place |

Caption: The main files of the React application.

## 3.3 Data flow

When a viewer opens a screening, the seat page requests the screening and the occupied seats
together. The map receives the current selection and the occupied identifiers, and the
summary receives the calculated prices, so both components show the same draft after every
change. The checkout page reads the draft from the shared state instead of the address,
because the address alone does not contain the seats of the previous screen.

## 3.4 Routing

The route identifies the item that is being viewed. Table 2 lists the eight routes with their
work, and the order in which a visitor meets them.

| Route | Page and work |
|---|---|
| `/` | the home page, with the featured film and the city picker |
| `/movies` | the catalogue, with a search and three filters |
| `/movies/:movieId` | one film, with its cast, its reviews and its verdict |
| `/movies/:movieId/showtimes` | the screenings of one film by date and theatre |
| `/seats/:showId` | the seat map of one screening and the summary |
| `/checkout` | the draft, the customer details and the payment method |
| `/confirmation/:bookingId` | the ticket of one booking |
| `/bookings` | the bookings of one email address, with the cancel action |

Caption: The browser routes and their work.

## 3.5 Shared and local state

`AppContext` holds the city, the customer and the booking draft, and it is memoised so a
change in one value does not redraw every page. The draft records the film, the theatre, the
screening, the date and the seats. A page keeps its own form fields and filters in `useState`,
because no other page needs them. The storage helper saves the city and the email in local
storage, so a refresh keeps the viewer in the same city.

## 3.6 Seat layout and pricing

`buildSeatMap` builds rows A to J. Rows A and B hold twelve seats each and the other eight
rows hold fourteen, so the map has 24 + 112 = 136 seats. The first character of a seat
identifier gives the row and therefore the category, which is the same rule that the database
function uses. Table 3 lists the three categories with the price at a base fare of 220
rupees.

| Category and rows | Seats | Price factor | Fare at 220 rupees |
|---|---|---|---|
| Premium, rows A and B | 24 | 1.55 | 341 rupees |
| Executive, rows C to F | 56 | 1.20 | 264 rupees |
| Normal, rows G to J | 56 | 1.00 | 220 rupees |

Caption: Seat categories and fares for the selected screening.

## 3.7 Price calculation

`getSeatPrice` reads the row letter, chooses the category and rounds the base price
multiplied by the factor to the nearest rupee. The application rounds each ticket before it
adds the amounts, which matters when the multiplication produces a fraction. The
`priceBreakdown` function then adds 28 rupees for each selected seat and returns the ticket
list, the subtotal, the fee, the count and the total. Both the seat page and the checkout
page call this function, so the two pages cannot disagree.

## 3.8 Worked example

For C1 and C2, the row letter C places both seats in the Executive category. Multiplying 220
by 1.20 gives 264 per ticket, so the subtotal is 528 and the two fees add 56. The expected
total of 584 is the value that the seat summary, the checkout page and the ticket must all
show, and it is the value used as a check in the demonstration.

## 3.9 Availability and conflict handling

The seat page starts the screening request and the seat request together. After the first
answer, `usePolling` asks for the occupied seats every five seconds until the viewer leaves
the page. If a refresh fails, the page keeps the last usable answer, so a short interruption
does not empty the plan. When a refresh succeeds, the page compares the booked identifiers
with the draft, removes the seats that are now taken and names them in a message. Polling can
only report a change that has already happened, so the server still checks the seats when it
receives the booking.

## 3.10 Booking and cancellation

The checkout page sends the draft to `/api/bookings`. The returned identifier decides the
address of the confirmation page, and the booking history reads the records of one email
address. A cancellation calls the cancel endpoint, which removes the seat rows and sets the
status to `CANCELLED`; the row stays in the history so the viewer keeps a record of the
reservation. A 409 answer from the server means that a seat was taken between the refresh and
the request, and the page returns the viewer to the map with a message.

## 3.11 Testing method

The tests use Jest and React Testing Library with a simulated browser. Three files cover the
three levels that the syllabus asks for: unit tests for the pure functions in
`bookingUtils`, component tests for `MovieCard` and `EmptyState`, and a manual browser pass
over the eight pages for the flow that needs a running server. The utility tests check the
row categories, the three multipliers, the first and last seat, the fee, the total and the
duration format.

## 3.12 Evaluation method

We started the Java API and the Vite development server, opened every route in Chrome at
1200 by 850 pixels, and recorded the screen of each page. We read the seat count on the map
and compared it with `SELECT seats_available` in MySQL, and we read the prices on the page and
compared them with the database function. We then ran the test suite and the production build
and recorded both results.

# 4. Results

## 4.1 Home page

The home page opened with Mumbai as the selected city and showed Spider-Man: Brand New Day
in the featured panel with its rating, genres, language and duration. The top bar offered
Home, Movies, My Bookings, a search box, the city picker and the login button. The two
actions under the film lead to the screening list and to the film details.

![Home page](screenshots/site-home.jpg)

Caption: The home page with the featured film and the city selection.

## 4.2 Film catalogue

The Movies page showed a search field and the controls for genre, language, rating and sort
order, with the films in a poster grid. The rating badge and the language come from the API,
and an upcoming film carries a label instead of a booking action. A remote poster that fails
to load leaves the title and the status visible on the card.

![Movies page](screenshots/site-movies.jpg)

Caption: The catalogue with the search box, the filters and the sort menu.

## 4.3 Film details

The details page showed the poster, the tagline, the rating, the genres, the language and the
duration, with separate actions for the trailer, the tickets and the reviews. The page also
listed the cinemas of the current city, which let us confirm that a screening existed before
opening the schedule.

![Film details page](screenshots/site-details.jpg)

Caption: The details of one film, with its booking actions.

## 4.4 Showtimes

The schedule grouped the times under each cinema and began the date strip on the current day.
Each time button carried the format and the base fare, so two screenings of the same film
could be compared within one date. The selected cinema was PVR Luxe Palladium, with a 2D
screening at 10:15 AM and 7:30 PM at 220 rupees and a 3D screening at 280 rupees.

![Showtimes page](screenshots/site-showtimes.jpg)

Caption: The screenings of one film in Mumbai, grouped by theatre.

## 4.5 Seat selection

The seat page showed the film, the date, the time and the format above the map, and the
summary on the right. The counter read 134 of 136 seats available, and the two grey seats
were A1 and A2, which are the two rows of `booking_seat` in the database. The legend named
the three states, and the checkout button was disabled with a message asking for at least one
seat.

![Seat selection page](screenshots/site-seats.jpg)

Caption: The seat map of screening 1 with the two occupied seats from the database.

## 4.6 Selection and fare

Selecting seats highlights them and enables the checkout button. The summary lists the seat
identifiers, the ticket count, the subtotal, the fee and the total, and the occupied count
does not change merely because the viewer selected a seat. The prices in the summary follow
Table 3, so two Executive seats show 528 rupees before the fee.

## 4.7 Checkout

The checkout page recovered the draft for the same film, cinema and screening, and the
payment panel offered UPI, card and net banking. The summary repeated the tickets, the
subtotal and the fee, so the viewer sees the same amount as on the map. The page labels the
payment as a simulation and warns against entering real credentials.

## 4.8 Invalid payment input

Submitting the form without a UPI identifier shows a message below the field and keeps the
viewer on the page. The seats and the amount stay visible, so the entry can be corrected
without repeating the booking steps. The check looks for the at sign in the value; a
correctly formatted demo entry passes the check but does not authorise a payment.

## 4.9 Ticket confirmation

A successful request leads to the confirmation page, which shows the booking identifier, the
film, the theatre, the date and time, the seats and the total. The identifier is the value
that the booking history uses, so the ticket can be found again after the draft is cleared.

## 4.10 Booking history

The My Bookings page reads the bookings of one email address and shows the status, the film,
the venue, the time, the seats and the amount of each one. A confirmed booking offers the
cancel action; a cancelled booking keeps its details and loses that action, so the two states
are easy to tell apart.

![Booking history](screenshots/site-bookings.jpg)

Caption: The booking history page with the lookup by email address.

## 4.11 Cancellation and seat release

A cancellation calls the cancel endpoint and the record returns with the status `CANCELLED`.
The seats of that booking leave `booking_seat`, so the next load of the map shows them free
and the counter returns to its earlier value. The booking row remains, which is why the
history still shows the reservation.

## 4.12 Automated test results

The production build completed and transformed 58 modules. Jest then ran three suites and
twenty checks, and every check passed. Table 4 groups the checks by the behaviour each suite
covers.

| Test suite | Checks | Passed | Failed |
|---|---|---|---|
| Booking utilities, rows and prices | 13 | 13 | 0 |
| Film card, links and badges | 4 | 4 | 0 |
| Empty state and loading label | 3 | 3 | 0 |
| All suites | 20 | 20 | 0 |

Caption: The front-end test results.

## 4.13 Build and deployment

`npm run build` produced the production files with hashed names and a smaller first load,
because each page is a separate file. The same build is served at the public address, where
the API paths answer on the same host. The API address is set through `VITE_API_URL`, so one
build can point at the local Java server or at the deployed service without a code change.

## 4.14 Limitations

The automated tests do not create a booking, so that path was checked in the browser with one
demo account. The evaluation covered one viewport, and a phone and a keyboard-only pass are
still needed. The payment is simulated and no gateway is called. A separate test with two
active browsers would be needed to measure how quickly one device sees a change made on
another, and how the server answers two claims that arrive together.

## 4.15 Conclusion

The website shows every page of the booking flow and keeps one price rule across the map, the
summary and the ticket. The seat map reports the availability of the database, refreshes
itself every five seconds and names a seat that another viewer took. The forms check their
values before they send a request, the pages handle loading, data, empty and error states,
and the twenty checks pass. The site is built with Vite and deployed at a public address, and
it runs against the same Java API and database as the other two parts of the project.

# References

Application source

Noirbox project team. (2026). Routes and lazy page loading [Source code]. `Project-1-main/src/App.jsx`.

Noirbox project team. (2026). Shared city, customer and draft state [Source code]. `Project-1-main/src/context/AppContext.jsx`.

Noirbox project team. (2026). Repeated requests for fresh data [Source code]. `Project-1-main/src/hooks/usePolling.js`.

Noirbox project team. (2026). Seat map, summary and ticket pages [Source code]. `Project-1-main/src/pages/`.

Noirbox project team. (2026). Seat rows, prices and fee [Source code]. `Project-1-main/src/utils/bookingUtils.js`.

Noirbox project team. (2026). API calls and error messages [Source code]. `Project-1-main/src/api.js`.

Tests and evidence

Noirbox project team. (2026). Front-end test suites [Test code]. `Project-1-main/src/__tests__/`.

Noirbox project team. (2026). Screenshots of the eight pages [Images]. `docs/screenshots/`.

Figures 2 to 7 show the site served by Vite against the Java API and MySQL, captured on 13
December 2026 at 1200 by 850 pixels. Table 4 reports the test run on the same project. The
cover follows the Department of Computer Science and Engineering circular dated 3 November
2026.
