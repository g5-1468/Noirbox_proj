# Final submission checklist — three subjects

One project, three evaluations. This page says what to open, what to say and which
file proves each rubric line.

Marks are from the three circulars:

| Subject | Code | Evaluation | Marks | Date |
|---|---|---|---|---|
| Database Management System | 24CSE0209 | Project Based Evaluation (Test 1) | 50 (scaled to 10) | 14–18 Dec 2026 |
| Programming in Java | 25CSE0202 | Continuous Evaluation 4 (Project Milestone) | 25 | 14–18 Dec 2026 |
| Front End Engineering-II | 25CSE0203 | Project Evaluation III (Capstone) | 40 | 14 Dec 2026 onwards |

---

## 1. Database Management System (50 marks)

| Rubric line | Marks | Proof in this repo | What to say |
|---|---|---|---|
| Case study | 5 | `docs/DBMS_Report.md` §2 | "A cinema chain needs one database for movies, shows, seats, bookings and reviews." |
| E-R diagram | 10 | `docs/DBMS_Report.md` §3 | Open the diagram, name the entities and the cardinalities. |
| ER to relational + normalization | 10 | `docs/DBMS_Report.md` §4–5, `database/01_schema.sql` | "Twelve tables, 3NF/BCNF, foreign keys with ON DELETE rules." |
| Use cases with procedural SQL | 15 | `database/05_use_cases.sql`, `database/04_procedures_functions.sql` | Run `CALL sp_book_ticket(...)`, then show the trigger changed `seats_available`. |
| Presentation and file | 10 | `docs/DBMS_Report.md` (title page, TOC, headings) | Submit the PDF export. |

**Run it in MySQL**

```sql
SOURCE database/01_schema.sql;
SOURCE database/02_triggers.sql;
SOURCE database/03_sample_data.sql;
SOURCE database/04_procedures_functions.sql;
CALL sp_book_ticket(3, 22, 'C1,C2', 'UPI', @id, @total);
SELECT @id, @total;
SELECT seats_available FROM movie_show WHERE show_id = 22;
CALL sp_theatre_report('Mumbai');
```

The repository includes `docs/screenshots/UC01.png` through `UC17.png`; the report
contains the corresponding evidence. UC13 intentionally shows error 1062, then proves
the transaction rollback. Run that use-case file with `mysql --force` (or execute in
Workbench and continue after the expected duplicate-key error).

---

## 2. Programming in Java (25 marks)

| Rubric line | Marks | Proof | What to say |
|---|---|---|---|
| Functional completeness | 7 | `java-app/src/noirbox/`, `serve.bat` | Demo the console menu and the API in the same run. |
| Reliability, testing, code quality | 4 | `java-app/test/`, `run-tests.bat` | "Input, JSON and exception tests pass; every input is validated." |
| GitHub, docs, setup | 4 | `README.md`, `docs/Java_Report.md` | Show the README setup steps and the commit history. |
| Demonstration | 4 | `run.bat`, `serve.bat` | Book a seat, show it in MySQL, book the same seat again and show the 409. |
| Technical understanding | 4 | `docs/Java_Report.md` §3 | OOP, collections, exceptions, JDBC, threads. |
| Communication | 2 | `docs/Viva_QA.md` | Answer with the file name and the method name. |

**Commands**

```bat
cd java-app
run.bat            :: console application
serve.bat          :: REST API used by the website
run-tests.bat      :: test suite (all tests must pass)
```

---

## 3. Front End Engineering-II (40 marks)

| Rubric line | Marks | Proof | What to say |
|---|---|---|---|
| Presentation | 5 | this checklist | Follow the demo script below. |
| UI + core JavaScript | 8 | `Project-1-main/src/pages`, `index.css` | Responsive layout, semantic HTML, ES6 modules and `async/await`. |
| React architecture | 10 | `App.jsx`, `AppContext`, `Checkout` form | Router, context, controlled inputs, hooks. |
| REST integration | 5 | `api.js` | Loading, empty, error and success states. |
| Testing, quality, GitHub, deployment | 7 | `src/__tests__/`, live URL | `npm test` passes; site is deployed; pages are lazy-loaded. |
| Individual viva | 5 | `docs/FEE_Report.md` | Explain your own file. |

**Commands**

```bash
cd Project-1-main
npm install
npm test          # Jest + React Testing Library
npm run dev       # http://localhost:5173
npm run build     # production build
```

---

## 4. Demo script (10 minutes, all three subjects)

1. **Website** — open the live URL. Search a movie, filter by language, open the show.
2. **Seats** — pick two seats. Point out the price per seat and the fee.
3. **Booking** — fill the form, pay (demo), show the ticket in My Bookings.
4. **Second device** — book the same seat on a phone: the site says the seat is taken
   and removes it from the selection.
5. **Database** — in MySQL, show the new `booking`, `booking_seat` rows and the
   `audit_log` row written by the trigger.
6. **Java** — run `run.bat` and show a booking from the console; run `run-tests.bat` and
   show all tests pass. The local React site, Java API and console use local MySQL. The
   current hosted Freebuff build is a separate Workers/D1 deployment.
7. **Code** — open `docs/DBMS_Report.md` (ER diagram), `docs/Java_Report.md` (classes),
   `docs/FEE_Report.md` (React) and finish with the rubric tables.

---

## 5. Before you submit

- [x] Database schema, trigger, sample-data and stored-program setup completed against the local MySQL instance.
- [x] `docs/screenshots/UC01.png` through `UC17.png` are present.
- [x] Replayed `database/01..05` on a disposable MySQL database. UC13 returned the expected duplicate-key error 1062 and its rollback proof returned zero booking and seat rows (15 Dec 2026).
- [x] `java-app/run-tests.bat` prints `ALL TESTS PASSED` (26 checks, 0 failed, 15 Dec 2026).
- [x] `Project-1-main`: `npm test` passes (20/20) and `npm run build` succeeds (15 Dec 2026).
- [x] Production dependencies are patched to Vite 8.4.3 and React Router 7.18.7; the lockfile is on GitHub `main` (commit `c6d3722`). `npm audit --omit=dev` reports 0 vulnerabilities.
- [ ] Full dependency audit still reports 18 moderate findings in the Jest/Babel test toolchain; no high or critical findings remain.
- [x] All three report PDFs exist; the report sources and PDF exports are aligned and use the required academic formatting and numbered figures.
- [ ] Clear the 8 existing Oxlint warnings in the React source, then rerun lint.
- [x] Reviewed setup, checklist and Vercel configuration are on GitHub `main` (commit `d139775`, 15 Dec 2026).
- [x] Vercel frontend build and API proxy configuration is in the repository root `vercel.json`.
- [x] Vercel production deployment is ready at `https://noirboxproj.vercel.app`; after the dependency update, `/`, `/api/health`, and `/api/movies` returned HTTP 200 (15 Dec 2026). Earlier smoke checks also passed `/movies`, cities, shows, show seats and reviews.
- [ ] Link the GitHub repository in Vercel to enable deploy-on-push; CLI deployment works, but Vercel rejected the repository connection.
- [ ] Review `NOIRBOX_FEE.pptx` before submitting: the existing local draft contains repeated/outdated content and an unrelated final slide. It remains untracked and was not added to GitHub.
- [ ] Do the phone-sized, keyboard-only and full booking demo checks noted as limitations in `docs/FEE_Report.md`.
- [ ] Recheck the production URL from the presentation network before the evaluation.
- [ ] Every member can explain one file without notes.
- [ ] Each student verifies their own contribution and follows the AI-use policy in the course circulars.

