# Clinic Token Queue: free, open-source clinic token queue system with phone tokens, a waiting room tv display, doctor call next and fair priority rules

[![Live demo](https://img.shields.io/badge/live%20demo-open-0f5f66?style=flat-square)](https://asimcreative.github.io/clinic-token-queue/) [![CI](https://github.com/asimcreative/clinic-token-queue/actions/workflows/ci.yml/badge.svg)](https://github.com/asimcreative/clinic-token-queue/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

Clinic Token Queue is a free, open-source token system for clinics that lets patients take a number on their phone, lets the doctor call the next patient and shows and reads out the number on a waiting room TV. It runs in the browser with sample data, so you can try every screen without creating an account.

[![Watch the demo video](docs/poster.png)](https://asimcreative.github.io/clinic-token-queue/docs/demo.mp4)

**[Watch the demo video](https://asimcreative.github.io/clinic-token-queue/docs/demo.mp4)** · **[Open the live demo](https://asimcreative.github.io/clinic-token-queue/)** · No sign-up, no install. Sample data loads on first visit.

## Try the live demo

| Screen | What it shows | Open |
|---|---|---|
| Patient phone | Patients choose a doctor, take a token and watch their place in line and the estimated wait. | [Open](https://asimcreative.github.io/clinic-token-queue/demo/#/take) |
| Reception desk | Add walk-ins, mark emergencies, take fees in cash or by bank transfer, fix mistakes and print token slips. | [Open](https://asimcreative.github.io/clinic-token-queue/demo/#/reception) |
| Doctor room | The patient in the room, a big call-next button, call again, no-show and the line with the reason for each place. | [Open](https://asimcreative.github.io/clinic-token-queue/demo/#/doctor) |
| Waiting room TV | The number in each room and who is next, with a chime and a spoken call-out and a QR code to take a token. | [Open](https://asimcreative.github.io/clinic-token-queue/demo/#/tv) |
| Owner report | Daily counts, average and longest wait, visit times, fees, tokens by hour, each doctor and the last seven days. | [Open](https://asimcreative.github.io/clinic-token-queue/demo/#/owner) |
| Settings and rules | Fair ordering rules such as emergency first, priority groups, doctors, rooms, fees and the call-out words. | [Open](https://asimcreative.github.io/clinic-token-queue/demo/#/settings) |

Tip: Open the patient, reception, doctor and TV screens in separate windows of the same browser, side by side, then take a token and press call next.

## Screenshots

**Patients pick a doctor and take a token on their phone**

![Patients pick a doctor and take a token on their phone](docs/screenshots/1-take-token.png)

**Their phone shows the token, the place in line and the wait**

![Their phone shows the token, the place in line and the wait](docs/screenshots/2-your-token.png)

**Reception adds walk-ins, marks emergencies and takes fees**

![Reception adds walk-ins, marks emergencies and takes fees](docs/screenshots/3-reception.png)

**The doctor calls the next patient with one tap**

![The doctor calls the next patient with one tap](docs/screenshots/4-doctor.png)

**The waiting room TV shows each room and who is next**

![The waiting room TV shows each room and who is next](docs/screenshots/5-waiting-room-tv.png)

**The owner sees daily counts, waiting times and fees**

![The owner sees daily counts, waiting times and fees](docs/screenshots/6-owner-report.png)

**The clinic sets fair ordering rules, such as emergency first**

![The clinic sets fair ordering rules, such as emergency first](docs/screenshots/7-fair-rules.png)

**The phone says when it is the patient's turn**

![The phone says when it is the patient's turn](docs/screenshots/8-your-turn.png)

## Features

- **Tokens on the phone:** Patients scan a QR code, pick a doctor and get a number with their place in line and an estimated wait.
- **Walk-ins at reception:** Reception gives tokens to patients without a phone, marks emergencies and can print a small token slip.
- **One-tap call next:** The doctor finishes the visit and calls the next patient with one button, with call again and no-show buttons too.
- **Waiting room TV:** A large display of the number in each room and who is next, with a chime and a spoken call-out after you turn sound on.
- **Fair ordering rules:** The clinic chooses emergency first, priority groups and their order, a fair turn for standard patients and where no-shows go back.
- **Reason for every place:** Reception and doctor screens show why each patient is where they are, such as Emergency first or Fair turn.
- **Live sync between screens:** A change on one screen shows on the others within a second, with no server.
- **Fees in cash or bank:** Reception marks each fee as paid in cash or by bank transfer, and the currency is set in Settings.
- **Owner report:** Tokens issued, patients seen, no-shows, average and longest wait, visit time, fees, tokens by hour and the last seven days.
- **CSV and print:** Download the day's tokens as a CSV file or print the report, a token slip or a QR poster for the counter.
- **Names stay off the TV:** The waiting room screen shows and reads out token numbers and rooms only, never patient names.

## How it works

1. The clinic sets its doctors, rooms, fees and ordering rules in Settings.
2. Patients scan the QR code on the TV or the counter and take a token on their phone, or reception adds them as walk-ins.
3. The app puts each doctor's line in order using the clinic's rules and shows the reason for each place.
4. The doctor presses call next. The TV shows the number, plays a chime and reads it out, and the patient's phone says it is their turn.
5. Reception marks fees as paid, handles no-shows and cancellations, and the owner reads the daily report.

## Who it is for

It is for small clinics, family doctors, child and skin specialists, labs and diagnostic centres that still call patients by shouting names or by paper slips. Reception gets one screen for walk-ins and fees, each doctor gets a call-next button, patients see their place in line on their phone, and the owner gets daily counts and real waiting times. Developers get a clean starting point in plain JavaScript that they can extend for a client.

## Run it on your own computer

It is plain HTML, CSS and JavaScript with no build step and no server code.

1. Download or clone this repository: `git clone https://github.com/asimcreative/clinic-token-queue.git`
2. In the folder, start any static file server, for example `python -m http.server 8000`
3. Open `http://localhost:8000/` in your browser.

To change the sample data, menu or settings, edit `demo/data.js` (clinic name, doctors, rooms, fees, priority groups, default rules and sample patients). Queue rules are in `demo/queue.js` and the look is in `demo/styles.css`.

## What this demo leaves out

This is a demo with no server, so data is kept in one browser and a patient's phone does not share tokens with the reception computer. There are no SMS or WhatsApp alerts, no staff accounts, no online payments and no backups. Wait times are estimates from today's average visit time. The spoken call-out uses the voices your browser has. It is a queue and record-keeping tool only: it does not give medical advice or a diagnosis. Staff decide who is an emergency, and the clinic sets its own priority rules.

## Need a custom version?

[Aymeetech](https://aymeetech.com) builds this kind of system for real businesses, with a real database, staff accounts, online payments, your own branding and support.

## FAQ

### How does a clinic token queue system work?

Each patient gets a number for a doctor. The doctor calls the next number from a screen, and a TV in the waiting room shows and announces it, so nobody has to shout names or stand at the door.

### Can emergency patients go before others?

Yes. Reception marks a patient as Emergency and, with the default rules, they go first. The clinic can also give priority to groups such as senior citizens and set a fair turn so standard patients are not skipped for too long.

### Can patients take a token from their phone?

Yes. The TV and a printable poster show a QR code that opens the take-a-token page. In this demo the data stays in one browser, so a real phone and the reception laptop do not share tokens until you add a server.

### Does the waiting room TV read out the number?

Yes, after someone taps Turn on sound on the TV. It plays a chime and uses the browser's built-in speech, so the voice depends on the device. The words can be changed in Settings.

### Does this app give medical advice?

No. It only keeps the queue and the visit records. It does not ask about symptoms and does not give any medical advice.

### Is Clinic Token Queue free?

Yes. It is open source under the MIT license. You can use it, change it and use it for clients.

### Where is the data stored?

In your own browser (localStorage). Nothing is sent to a server, so the demo works offline, but data on one device is not shared with another device.

### Can I use it for a real business?

Use it to try the idea, show a client or start your own version. A real business usually needs a database, staff accounts and backups, which this demo leaves out on purpose.

### Can I get a custom version?

Yes. [Aymeetech](https://aymeetech.com) builds custom versions with a real database, staff accounts, online payments and your branding.

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Run `npm test` before you open a pull request.

## License

MIT. Made by [Muhammad Asim Saleem](https://www.asimsaleem.dev). More free projects: [asimcreative.github.io](https://asimcreative.github.io/).
