# VEEVUX-Staff-Portal
VEEVUX Corporate Staff Website

A lightweight staff portal for **VEEVUX Digital Ventures Pvt Ltd**: attendance with breaks and lunch, leave reports, overtime, project status reports and shared notes. Works on phone and laptop and can be installed as an app.

## Screenshots
| Login | Staff (phone) | Admin attendance |
|---|---|---|
| ![Login](previews/1-login-staff.png) | ![Staff](previews/3-staff-mobile.png) | ![Admin](previews/4-admin-attendance-laptop.png) |

## Features
**Staff**
- Morning Entry, Break (any number of times), Lunch, Day End - staff press each entry themselves; the server records the time
- Live Worked, Break and Lunch hours, plus the last 7 days
- Leave messages to admin, OT entries (staff can edit), up to 10 project status reports
- Read and download notes shared by admin

**Admin (2 admins)**
- Day-by-day attendance for every staff member: in, breaks, lunch, out, hours worked
- Leave reports, OT entries and project reports; remove finished projects from the admin list (staff are not told)
- Add / edit / remove staff, set staff passwords, upload notes
- Settings: change own password, set another admin's password, evening auto-close time, Saturday/Sunday holiday

**General**
- Mobile-first layout, installable as an app (PWA)
- Passwords stored hashed (bcrypt); admin login needs a 6-digit verification code shown on screen

## Tech stack
Node.js, Express, plain HTML / CSS / JavaScript, JSON file storage (`data/db.json`), bcryptjs, multer.

## Run locally
1. Install [Node.js](https://nodejs.org) (LTS).
2. `npm install`
3. Copy `seed-users.example.json` to `seed-users.json` and put your real admins and staff in it.
4. Optional: copy `.env.example` to `.env` to change the port.
5. `npm start` then open http://localhost:3000

The accounts in `seed-users.json` are created on the first start. Change passwords later in Admin > Staff / Settings.

## Project structure
```
server.js              API + login + attendance logic
public/                pages (login, staff, admin), styles, logo, PWA files
seed-users.example.json  sample users (copy to seed-users.json)
data/                  created at runtime (database + uploads) - not in git
```

## Security notes
- `.env`, `data/` and `seed-users.json` are in `.gitignore`; never commit them.
- Use strong admin passwords. Run behind HTTPS (e.g. staff.vux.in) in production.
- The admin verification code is shown on the same screen as the login, so it is a convenience check, not a separate device factor.

## License
Private / internal use - all rights reserved by VEEVUX Digital Ventures Pvt Ltd.
