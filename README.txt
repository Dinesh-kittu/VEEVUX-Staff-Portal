RUN
1. Open the INNER veevux-portal folder in VS Code (the one that shows package.json)
2. npm install
3. npm start   -> http://localhost:3000
(.env is optional now: PORT only. No email settings needed.)

LOGINS (edit seed-users.json BEFORE the first start; delete the "data" folder to re-seed)
Admin 1: admin1@vux.in  Vux@Admin#101
Admin 2: admin2@vux.in  Vux@Admin#102   -> change both inside Admin > Settings after first login
Staff 1-10: staff1@gmail.com ... staff10@gmail.com, passwords Staff@101 ... Staff@110

ADMIN 6-DIGIT CODE: after email+password, the code appears as a popup message at the top of Chrome (and a banner on the page). Type it to finish login. Valid 5 minutes. No QR, no email.

PHONE: PC and phone on the same Wi-Fi -> open http://<PC-IP>:3000 on the phone (run ipconfig for the IP).
Install as an app (Add to Home Screen) works fully once the site is on https (e.g. staff.vux.in).
