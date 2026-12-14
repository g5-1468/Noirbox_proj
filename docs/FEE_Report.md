---
subject: Front End Engineering-II
title: Noirbox – Online Movie Ticket Booking
supervisor: Dr. Neha Gupta
group: Group G5
members: Bhavesh (2510990436); Keshav Gupta (2510990405); Devansh (2510991468); Ruhaan (2510990135)
---

# Abstract

Noirbox books cinema tickets in a browser. A viewer picks a city, a film and a screening,
then a few seats. The demo checkout returns a ticket with a booking number that can be
opened again later.

Timing is the hard part. A seat can be free when the viewer opens the map and sold by the
time the viewer pays. So the React interface keeps the chosen seats in a draft in the
browser, apart from the confirmed booking. Every five seconds it asks the server for the
booked seats of that screening. If one of the draft seats has just gone, the page drops it
and names it. The rest of the selection stays.

The site has eight pages and one layout. Each page loads lazily, the city and the demo
customer sit in a shared context, and every request goes through one small API module.
Twenty checks in three Jest suites cover the price rules and the main components; all of
them pass. For the evaluation we opened every page against the running API at 1200 by 850
pixels. Screening 1 showed 134 of 136 seats free. The two occupied seats were A1 and A2 from
the database, and an Executive seat cost 264 rupees against the base fare of 220. The
production build completes too. We did not test a real payment gateway, two viewers booking
at the same moment, or keyboard-only navigation.

# 1. Introduction

## 1.1 Background

One ticket hides several decisions. A viewer may know the film and still compare the
distance, the time and the cost. A family that wants adjacent seats will turn down a nearby
screening if the only free seats sit in different rows. Noirbox groups these decisions
around the screening. The film says what plays, the screening says where and when, and a
seat number means something only inside one screening.

## 1.2 Where the website sits in the project

The project has three parts. The website draws the pages, a Java program answers its
requests, and MySQL stores the rows. The pages never touch the database. They call the API
and get JSON back. Figure 1 shows the three layers.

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

This report covers the front end only: the pages, the router, the state, the API calls, the
seat map, the forms and the tests. The Java program and the database have their own reports.
The site runs against the local Java API, and the deployed build calls the same `/api` paths
on the public host. One environment variable sets that address.

## 1.4 Project objectives

The first objective is a quick way to find a suitable screening. The catalogue must put the
bookable films apart from the upcoming ones. The screening page must show the date, the
theatre and the price before a seat is chosen.

### 1.4.1 Make the price predictable

The starting price cannot explain a mixed selection. The viewer has to see which seats were
chosen, how many tickets they make and what the fee adds. One calculation feeds the map, the
summary and the checkout page, so the amount stays the same as the viewer moves between
them. At a base fare of 220 rupees a Normal seat costs 220 and an Executive seat costs 264.
Both together cost 484, and two fees of 28 rupees make the total 540. Swapping the Executive
seat for a Normal seat cuts 44 rupees.

### 1.4.2 Keep the selection current

The second objective is to survive a change in availability without losing the whole
booking. Say another viewer books C1 while C1 and C2 are selected. The first viewer should
learn which seat went and keep C2. A failed refresh must leave the last usable seat map on
screen, so a short network drop does not empty the page.

### 1.4.3 Make the outcome easy to check

A confirmed booking needs an identifier the viewer can use later. A cancelled ticket must
stay visible in the history. With both, the viewer can check a reservation after leaving the
checkout page.

## 1.5 Significance of the project

### 1.5.1 Feedback during a booking

A blank seat map can mean three things. The browser is still waiting, the request failed, or
the screening has no free seat. A loading indicator, an error message and a full map answer
those three questions. The shared components give every page the same four states. The fix
depends on what is wrong: a missing UPI identifier is corrected in the form, and a seat
conflict sends the viewer back to the map.

### 1.5.2 Engineering significance

The interface makes correctness visible. A pricing error shows up as a wrong total. A state
error carries the seats of an earlier screening into the checkout page. So we used two kinds
of evidence. Automated tests cover the rules that can be repeated, and a browser run follows
the pages in order and compares the data with the database. Section 4 presents both.

# 2. Problem Definition and Requirements

## 2.1 Problem statement

Build a browser application where a viewer chooses an available screening and books one or
more seats at a visible price. The screening must stay selected through checkout. An invalid
selection must be reported. A confirmed booking must be reviewable and cancellable.

## 2.2 Functional requirements

The catalogue must search by title and filter by genre, language and rating. A viewer must
be able to inspect a film before choosing a date and a theatre. The seat map must tell free,
selected and occupied seats apart. It must block checkout on an empty selection, and the
total must change when the selection changes. A new screening must clear the seats of the
previous one. Checkout needs a customer and a payment method. A successful request must show
a ticket with the identifier, the film, the venue, the time, the seats and the amount. The
booking history must allow a cancellation of a confirmed reservation.

## 2.3 Quality requirements

A failed refresh must keep the last usable seat map. A failed first request must say that
the data did not load, so the viewer can tell an error from an empty result. The layout must
work on a phone, a tablet and a desktop. Repeated controls must use the same labels, and the
summary must stay in the same place. The first load must stay small. That means loading a
page only when it is opened, and not repeating an API call on every key press.

## 2.4 Software and hardware requirements

The front end needs a browser with JavaScript on. Development uses Node.js and npm for the
packages, Vite for the build and the development server, and Jest with React Testing Library
for the tests. The evaluation used Node.js 24 and Google Chrome. Locally the site calls the
Java API on port 8080; the deployed build uses the same-origin `/api` paths. An ordinary
laptop runs the site and the build tools. The project states no minimum processor speed or
memory size.

## 2.5 Data sets and test conditions

The pages read the same data as the other two parts: six cities, ten theatres, twelve films
and 309 screenings, with three bookings of six seats. The demonstration used Mumbai, the
film Spider-Man: Brand New Day and screening 1, which had two seats booked. The map
therefore showed 134 free seats, and the two grey seats were the two rows in the database.
The screenshots in section 4 come from the site built from this repository and served by
Vite, with the Java API and MySQL on the same machine. No mock data was used.

# 3. Proposed Design and Methodology

## 3.1 Application structure

The site is a single-page application. `App.jsx` defines the routes and puts every page
inside one layout, so the navigation bar and the footer stay put. Each page is imported with
`React.lazy`. The browser downloads the code of a page only when the viewer opens it, and a
`Suspense` block shows a loading state while it arrives. An unknown address goes back to the
home page.

## 3.2 Source file structure

Table 1 lists the main files. A page gathers the data for one screen. A component draws a
control that appears on several screens. A utility holds a plain function that can be tested
without a browser.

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

When a viewer opens a screening, the seat page asks for the screening and the occupied seats
together. The map gets the current selection and the occupied identifiers. The summary gets
the calculated prices. Both components therefore show the same draft after every change. The
checkout page reads the draft from the shared state and not from the address, because the
address does not carry the seats of the previous screen.

## 3.4 Routing

The route names the item that is being viewed. Table 2 lists the eight routes, their work
and the order in which a visitor meets them.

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

`AppContext` holds the city, the customer and the booking draft. It is memoised, so a change
in one value does not redraw every page. The draft records the film, the theatre, the
screening, the date and the seats. A page keeps its own form fields and filters in
`useState`, because no other page needs them. The storage helper saves the city and the
email in local storage, so a refresh keeps the viewer in the same city.

## 3.6 Seat layout and pricing

`buildSeatMap` builds rows A to J. Rows A and B hold twelve seats each. The other eight rows
hold fourteen, so the map has 24 + 112 = 136 seats. The first letter of a seat identifier
gives the row and so the category, which is the same rule the database function uses. Table
3 lists the three categories with the price at a base fare of 220 rupees.

| Category and rows | Seats | Price factor | Fare at 220 rupees |
|---|---|---|---|
| Premium, rows A and B | 24 | 1.55 | 341 rupees |
| Executive, rows C to F | 56 | 1.20 | 264 rupees |
| Normal, rows G to J | 56 | 1.00 | 220 rupees |

Caption: Seat categories and fares for the selected screening.

## 3.7 Price calculation

`getSeatPrice` reads the row letter, picks the category and rounds the base price times the
factor to the nearest rupee. Each ticket is rounded before the amounts are added, which
matters when the multiplication gives a fraction. `priceBreakdown` then adds 28 rupees for
each selected seat and returns the ticket list, the subtotal, the fee, the count and the
total. The seat page and the checkout page both call it, so the two cannot disagree.

## 3.8 Worked example

Seats C1 and C2 both fall in the Executive category, because both start with C. At 220 times
1.20 each ticket is 264. The subtotal is 528, and the two fees add 56. The seat summary, the
checkout page and the ticket must all show 584, and the demonstration checks that number.

## 3.9 Availability and conflict handling

The seat page sends the screening request and the seat request together. After the first
answer, `usePolling` asks for the occupied seats every five seconds until the viewer leaves.
A failed refresh keeps the last usable answer, so a short interruption does not empty the
plan. A good refresh compares the booked identifiers with the draft, removes the seats that
are now taken and names them in a message. Polling reports only changes that already
happened, so the server still checks the seats when the booking arrives.

## 3.10 Booking and cancellation

The checkout page posts the draft to `/api/bookings`. The identifier that comes back builds
the address of the confirmation page, and the history reads the records of one email
address. A cancellation calls the cancel endpoint. That removes the seat rows and sets the
status to `CANCELLED`, and the row stays so the viewer keeps a record. A 409 from the server
means a seat went between the refresh and the request. The page then returns the viewer to
the map with a message.

## 3.11 Testing method

The tests use Jest and React Testing Library with a simulated browser. Three files cover the
three levels the syllabus asks for. Unit tests check the pure functions in `bookingUtils`,
component tests check `MovieCard` and `EmptyState`, and a manual browser pass walks the
eight pages for the flow that needs a running server. The utility tests cover the row
categories, the three multipliers, the first and last seat, the fee, the total and the
duration format.

## 3.12 Evaluation method

We started the Java API and the Vite development server and opened every route in Chrome at
1200 by 850 pixels. Each page was recorded. We compared the seat count on the map with
`SELECT seats_available` in MySQL, and the prices on the page with the database function.
Last we ran the test suite and the production build and wrote both results down.

# 4. Results

## 4.1 Home page

The home page opened with Mumbai selected. The featured panel showed Spider-Man: Brand New
Day with its rating, genres, language and duration. The top bar carried Home, Movies, My
Bookings, a search box, the city picker and the login button. The two buttons under the film
lead to the screening list and to the film details.

![Home page](screenshots/site-home.jpg)

Caption: The home page with the featured film and the city selection.

## 4.2 Film catalogue

The Movies page showed a search field, the controls for genre, language, rating and sort
order, and the films in a poster grid. The rating badge and the language come from the API.
An upcoming film carries a label instead of a booking button. When a remote poster fails to
load, the title and the status stay visible on the card.

![Movies page](screenshots/site-movies.jpg)

Caption: The catalogue with the search box, the filters and the sort menu.

## 4.3 Film details

The details page showed the poster, the tagline, the rating, the genres, the language and
the duration. The trailer, the tickets and the reviews each had their own action. The page
also listed the cinemas of the current city, which let us confirm that a screening existed
before opening the schedule.

![Film details page](screenshots/site-details.jpg)

Caption: The details of one film, with its booking actions.

## 4.4 Showtimes

The schedule grouped the times under each cinema, and the date strip began on the current
day. Each time button carried the format and the base fare, so two screenings of the same
film could be compared within one date. The selected cinema was PVR Luxe Palladium, with a
2D screening at 10:15 AM and 7:30 PM at 220 rupees, and a 3D screening at 280 rupees.

![Showtimes page](screenshots/site-showtimes.jpg)

Caption: The screenings of one film in Mumbai, grouped by theatre.

## 4.5 Seat selection

The seat page showed the film, the date, the time and the format above the map, and the
summary on the right. The counter read 134 of 136 seats available. The two grey seats were
A1 and A2, the two rows of `booking_seat` in the database. The legend named the three
states, and the checkout button was disabled with a message asking for at least one seat.

![Seat selection page](screenshots/site-seats.jpg)

Caption: The seat map of screening 1 with the two occupied seats from the database.

## 4.6 Selection and fare

Selecting a seat highlights it and enables the checkout button. The summary lists the seat
identifiers, the ticket count, the subtotal, the fee and the total. The occupied count does
not move just because the viewer selected a seat. Prices follow Table 3, so two Executive
seats show 528 rupees before the fee.

## 4.7 Checkout

The checkout page brought back the draft for the same film, cinema and screening. The
payment panel offered UPI, card and net banking. The summary repeated the tickets, the
subtotal and the fee, so the amount matches the map. The page labels the payment as a
simulation and warns against real credentials.

## 4.8 Invalid payment input

Sending the form without a UPI identifier shows a message below the field and keeps the
viewer on the page. The seats and the amount stay visible, so the entry can be fixed without
repeating the steps. The check looks for the at sign. A well-formed demo entry passes but
authorises no payment.

## 4.9 Ticket confirmation

A successful request opens the confirmation page. It shows the booking identifier, the film,
the theatre, the date and time, the seats and the total. The history uses the same
identifier, so the ticket can be found after the draft is cleared.

## 4.10 Booking history

My Bookings reads the bookings of one email address. Each row shows the status, the film,
the venue, the time, the seats and the amount. A confirmed booking offers the cancel action.
A cancelled booking keeps its details and loses that action, so the two states are easy to
tell apart.

![Booking history](screenshots/site-bookings.jpg)

Caption: The booking history page with the lookup by email address.

## 4.11 Cancellation and seat release

A cancellation calls the cancel endpoint and the record comes back with the status
`CANCELLED`. The seats leave `booking_seat`. The next load of the map therefore shows them
free, and the counter returns to its earlier value. The booking row stays, which is why the
history still lists the reservation.

## 4.12 Automated test results

The production build finished and transformed 58 modules. Jest then ran three suites and
twenty checks, and all of them passed. Table 4 groups the checks by the behaviour each suite
covers.

| Test suite | Checks | Passed | Failed |
|---|---|---|---|
| Booking utilities, rows and prices | 13 | 13 | 0 |
| Film card, links and badges | 4 | 4 | 0 |
| Empty state and loading label | 3 | 3 | 0 |
| All suites | 20 | 20 | 0 |

Caption: The front-end test results.

## 4.13 Build and deployment

`npm run build` writes the production files with hashed names and a smaller first load,
because each page is its own file. Local builds use the Java API at port 8080. The existing
Freebuff deployment is a separate Cloudflare Worker + D1 service, so it shares the REST
contract but not the local MySQL database. The root `vercel.json` configures a Vercel
frontend build and proxies `/api/*` to the current Freebuff service; a Vercel account link
and production deployment are still required before calling that deployment complete.

## 4.14 Limitations

The automated tests do not create a booking, so that path was checked in the browser with
one demo account. The evaluation covered one viewport; a phone pass and a keyboard-only pass
are still needed. The payment is simulated and no gateway is called. Measuring how fast one
device sees a change from another needs two open browsers, and so does testing two claims
that arrive together.

## 4.15 Conclusion

The website shows every page of the booking flow and keeps one price rule across the map,
the summary and the ticket. The seat map reports what the database holds, refreshes every
five seconds and names a seat that another viewer took. The forms check their values before
they send a request. The pages handle loading, data, empty and error states, and the twenty
checks pass. In local academic use, the site runs against the Java API and MySQL. The
existing hosted Freebuff version uses a separate Worker/D1 backend; the Vercel deployment
is configured in the repository but remains pending account authorization and verification.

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

