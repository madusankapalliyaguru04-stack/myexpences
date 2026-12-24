# BOC SMS → My Expenses (iPhone)

BOC එකෙන් සල්ලි වැටෙන / කැපෙන මැසේජ් එකක් ආවම:

`SMS → iPhone Shortcut → ඔයාගේම Google Apps Script → My Expenses app → ඔයා Confirm කරනවා → account එකට + / −`

එක පාරක් විතරක් setup කරන්න ඕන. විනාඩි 10ක් විතර යනවා. ගාස්තු නැහැ.

## 1. Google Apps Script එක (computer එකෙන් කරන එක ලේසියි)

1. <https://script.google.com> → **New project**.
2. තියෙන code ඔක්කොම මකලා, [`bank-inbox.gs`](bank-inbox.gs) file එකේ code එක paste කරන්න.
3. `const SECRET = 'CHANGE-ME';` කියන තැන `CHANGE-ME` වෙනුවට ඔයාගේම දිග password එකක් දාන්න
   (ඉංග්‍රීසි අකුරු සහ ඉලක්කම් විතරයි, 20ක් හෝ වැඩි). **Save** කරන්න.
   - `const SENDERS = ['BOC'];` කියන්නේ මැසේජ් ගන්න bank ලැයිස්තුව. Messages app එකේ පේන sender නම දාන්න.
     වෙන bank එකකුත් ඕන නම්: `['BOC', 'ComBank']`. වෙන අයගෙන් එන ඒවා save වෙන්නේ නැහැ.
4. **Deploy → New deployment** → ⚙️ → **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
5. **Deploy**. Google permission ඇහුවොත් allow කරන්න ("unverified app" ආවොත් **Advanced → Go to …**, මේක ඔයාගේම script එක).
6. **Web app URL** එක copy කරන්න (`/exec` වලින් ඉවර වෙන්නේ).

ඔයාගේ **sync link** එක මේකයි (URL එකට පස්සේ `?key=` සහ ඔයාගේ password එක):

```
https://script.google.com/macros/s/XXXXXXXX/exec?key=YOUR_PASSWORD
```

මේ link එක කාටවත් දෙන්න එපා. GitHub එකට දාන්නත් එපා.

## 2. App එකට link එක දාන්න

App එක open කරන්න → ⚙️ → **🏦 Bank SMS auto-sync** → link එක paste කරන්න → **Save and check now**.
`Last check …: OK` කියලා පෙන්නන්න ඕන.

## 3. iPhone Shortcut automation එක

1. **Shortcuts** app → **Automation** tab (iOS version එක අනුව Library ඇතුළේ තියෙන්න පුළුවන්) → **+** → **Message**.
2. **Message Contains** → `banking with BOC` ලියන්න. Sender හිස්ව තියන්න.
3. **Run Immediately** තෝරන්න ("Notify When Run" ඕන නම් off කරන්න) → **Next** → **New Blank Automation**.
4. Action එකක් add කරන්න: **URL Encode**.
   - Input එකට **Shortcut Input** තෝරන්න → ඒක ආයෙ tap කරලා **Content** තෝරන්න.
5. තව action එකක්: **Get Contents of URL**.
   - URL එකට ඔයාගේ sync link එක paste කරලා, අගට `&from=` ලියන්න.
   - keyboard එක උඩින් **Shortcut Input** තෝරලා → ඒක tap කරලා **Type: Message**, **Get: Sender** තෝරන්න.
   - ඊට පස්සේ `&sms=` ලියලා, **URL Encoded Text** variable එක තෝරන්න.
   - Method: **GET** (default එක).
6. **Done**.

අවසාන URL එක මෙහෙම පේන්න ඕන: `…/exec?key=YOUR_PASSWORD&from=[Sender]&sms=[URL Encoded Text]`

## 4. Test කරන්න

**Shortcut එක දුවනවද, අනිත් අය block වෙනවද:** වෙන phone එකකින් ඔයාගේ number එකට මේක යවන්න:

```
Transfer Credit Rs 1.00 To A/C No XXXXXXXXXX533. Balance available Rs 1.00 - Thank you for banking with BOC
```

විනාඩියකින් විතර sync link එක Safari එකේ open කරන්න. `"ignoredSender":"+94…"` විදියට ඒ phone number එක පේනවා නම්
හරි: shortcut එක වැඩ, bank එකෙන් නොවන මැසේජ් ගන්නේ නැහැ.

**Bank එකෙන් එන ඒවා:** ඊළඟ ඇත්ත BOC transaction එකෙන් පස්සේ app එක open කරන්න. Home එකේ
**"1 bank message to confirm"** පේන්න ඕන. නැත්නම් link එක open කරලා `ignoredSender` එකේ තියෙන නම බලන්න.

## හැමදාම පාවිච්චි කරන විදිය

1. SMS එක එනවා. Shortcut එක ඉබේම දුවනවා.
2. App එක open කරනවා. Home එකේ මැසේජ් එක තියෙනවා.
3. Tap කරලා **Account**, **category** (මොකටද ගියේ / කොහෙන්ද ආවේ), note තෝරලා **Confirm**.
   - ඔයාගේම account දෙකක් අතර මාරු කරපු එකක් නම් **Internal** තෝරලා අනිත් account එක තෝරන්න. Income / expense එකට එකතු වෙන්නේ නැහැ.
   - වෙන කෙනෙක්ට යවපු එකක් නම් **External** තෝරන්න. ඒක expense එකක් විදියට ගණන් වෙනවා.
   - Transfer එකකට bank දෙකෙන්ම මැසේජ් ආවොත්, දෙවෙනි එකේදී app එක "Already recorded" කියලා පෙන්නනවා. ඒකත් Confirm කරන්න, දෙපාරක් එකතු වෙන්නේ නැහැ.
4. එතකොට තමයි account එකේ ගාණ අඩු හෝ වැඩි වෙන්නේ.

## දැනගන්න ඕන දේවල්

- Automation එක වැඩ කරන්නේ **setup කළාට පස්සේ** එන මැසේජ් වලට විතරයි. පරණ ඒවා Messages එකෙන් copy කරලා
  app එකේ **Add → 📋 Add from bank SMS** එකට paste කරන්න.
- SMS එක එන වෙලාවේ **mobile data / Wi-Fi off** නම් ඒ මැසේජ් එක app එකට යන්නේ නැහැ. ඒක අතින් paste කරන්න.
- `Balance available` තියෙන transaction මැසේජ් විතරයි ගන්නේ. OTP ගන්නේ නැහැ.
- Transaction මැසේජ් එක ඔයාගේම Google account එකේ script එකේ තාවකාලිකව තියෙනවා. App එකට ආවම මැකෙනවා.
- Script එක වෙනස් කළොත්: **Deploy → Manage deployments → ✏️ → Version: New version → Deploy** (URL එක වෙනස් වෙන්නේ නැහැ).
- App එකට මැසේජ් එන්නේ නැත්නම්: ⚙️ → Bank SMS auto-sync එකේ status එක බලන්න. Shortcuts වල automation එක on ද, `Run Immediately` ද බලන්න.
