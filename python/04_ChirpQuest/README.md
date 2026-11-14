# 04_ChirpQuest: North Texas Bird Guide ⭐

<!-- circuit-card --> 🔌 **Circuit cards:** [ChirpQuest Bird Guide](https://narendrakumarachari.github.io/hana-projects/cards/py-chirpquest.html)

> A web app for kids about 95 North Texas birds. Pip the Cockatiel, the mascot, answers bird questions using Google Gemini AI. It also has real bird photos, a spotting checklist, bird videos and unlockable badges. It's written in Python (Flask) with all the HTML, CSS and JavaScript in the same file.

## Run it
```bat
cd C:\Users\narendra\HanaProjects\python
venv\Scripts\activate
pip install -r requirements.txt        :: first time only
python 04_ChirpQuest\chirpquest.py
```
Then open **http://127.0.0.1:5000** in a browser.

### 🔑 Gemini API key
The key is **not** in the code. It is read from **`04_ChirpQuest/.env`**:
```
GEMINI_API_KEY=your-key-here
GEMINI_API_KEY_2=a-backup-key   (optional)
```
- **Backup key:** when every model on the first key is used up (429 "too many requests"), Pip moves to `GEMINI_API_KEY_2` and starts again at the first model. It works best if the backup key comes from a different Google project, because each project has its own free limit.
- On this PC, `.env` already contains the key that used to be written in `chirpquest.py`.
- On a new PC, or after cloning from GitHub: copy `.env.example` to `.env` and paste a key. Free keys: <https://aistudio.google.com/apikey>.
- `.env` is git-ignored, so it never reaches GitHub.
- **No key?** The app still runs. Pip answers from a small built-in list (cardinal, owl, blue jay, hummingbird, hello).

### 🏠 Share it on your home Wi-Fi
Add `CHIRPQUEST_WIFI=1` to `.env` and restart ChirpQuest. Then phones, tablets and laptops on the **same Wi-Fi** can open `http://<this computer's Wi-Fi address>:5000` (ChirpQuest prints the address when it starts, like `http://192.168.1.157:5000`). It only works inside the house, not across the internet. Wi-Fi visitors count as visitors, like ngrok users: the 👑 main password still only works on the computer running ChirpQuest. Windows Firewall decides which networks can connect (a grown-up's choice). Leave the line out (or set it to 0) to keep ChirpQuest on this computer only.

### 👑 Main password (for the ChirpQuest team only)
**👪 Manage Accounts** (grown-ups only) has two kinds of passwords: each family's own parent password (see 👨‍👩‍👧 Families below), and the **main password** for the ChirpQuest team, which unlocks everything (👪 Manage Accounts → 👑 For the ChirpQuest team only). The first time, ChirpQuest asks the team to **make** the main password, right on the website. Rules that keep it safe:
- It can only be made when there isn't one yet, and only on **the computer running ChirpQuest** (never through a shared ngrok link), so a stranger can't grab it first.
- It also only **works** on the computer running ChirpQuest. People using an ngrok link don't even see the 👑 button, the server refuses main-password logins from them (so nobody can try guessing it), and team-only things (deleting accounts, Bird Counts, family resets) are blocked for them too. Family parents can still use Manage Accounts through ngrok for their own kids.
- Changing it (🔑 Change main password, inside Manage Accounts) needs the current one.
- It's stored as a salted hash in `chirpquest_accounts.db`, never as the password itself. (In the code it's called the "owner" or "parent" password.)

**Forgot it?** Add a line `PARENT_PASSWORD=a-new-password` to `.env` and restart ChirpQuest. That password always works too, so you can get back in and change the main password.

## Features (the tabs in the app)
| Tab | What it does | How |
|---|---|---|
| 🏠 Welcome | Pip mascot (click it to hear a whistle). **Bird Facts** are pulled live from Wikipedia and rewritten for kids by Gemini, each with a link to Cornell's *All About Birds*. **Bird of the Day**: a random bird from *all* ~300 wild species seen around North Texas (not just the Bird Book). Introduced birds count only if they really live wild here (House Sparrow, European Starling, Rock Pigeon, Eurasian Collared-Dove, Mallard, Monk Parakeet: `WILD_INTRODUCED_OK`), so escaped pets and farm birds like budgies, chickens, peafowl and Muscovy Ducks are left out, with a real photo, its sighting count, and an "Ask Pip about it" button. **Bird Sounds**: real recordings with a scrolling spectrogram, like Merlin's. **Birding Weather**: a 0–100 "birding score" plus sunrise and sunset. **Live Bird Map** of real bird sightings within 50 km over the last day, week or month (Bird Book birds get a teal map pin with their cartoon face; other birds get a smaller gray **?** pin; tap any pin for the photo). While the Welcome page is open, the map checks for new sightings **every 10 seconds** (it only redraws when something changed, and never while a pin's popup is open). Besides the newest 200 sightings, every Bird Book bird seen in the chosen time gets at least one pin (its latest sighting), collected slowly in the background and refreshed every 10 minutes, with a "Most-seen birds" chart and a 📍 Near me button | `/api/facts` (Wikipedia → Gemini, cached 12 h), `/api/bird_of_the_day?mode=` (iNaturalist species with ≥ 25 sightings within 150 km of DFW, cached 1 day), `/api/sightings` (iNaturalist, cached 10 s), Open-Meteo weather (browser), Leaflet + OpenStreetMap map |
| 💬 Ask Pip | Chat with Pip: kid-friendly, 2–4 sentence answers, plus quick-question buttons. Pip knows exactly which 95 birds are in the Bird Book (and says so kindly when a bird isn't). In 💾 Normal mode Pip also knows your sightings and badges, so you can ask "Which birds haven't I seen yet?" | `/api/chat` → Gemini (see the models below); Pip's instructions come from `pip_instructions()` |
| 🔎 Research this bird | A **🔎 Research this bird** button under every Bird Book bird (and on Bird of the Day and Photo ID results) opens a research page: real photos, 🔊 call, what it is, how to recognize it, how big it is (compared with a robin, sparrow, pigeon or crow), what it eats, where it nests, how it's doing in the wild (IUCN Red List), when to see it in Texas (season chart), and a map of sightings near DFW from the last 30 days. **Every fact says its source** with a link (Wikipedia, iNaturalist, or the ChirpQuest season chart); Pip only uses what those sources say. Also Pip's tips for finding one, "Ask Pip more" questions, and links to All About Birds, Audubon, Wikipedia and iNaturalist. **✍️ My report:** write your own report (saved on this computer) and press 🧐 *Pip, give me tips*: Pip says what's good, what's missing, which facts need a source and how to say things more clearly, but **helps with the draft, never the final**. Ask Pip won't write reports either | `/api/research` (Wikipedia + iNaturalist + season data → Gemini, cached 6 h), `/api/research/tips` (one every 10 s) |
| 📖 Bird Book | **95 species** (only 4 non-native ones, all very common: European Starling, House Sparrow, Rock Pigeon and Eurasian Collared-Dove), each with a **cartoon drawing made by code**. Tap it to see a real Creative-Commons photo. Each card shows the bird's **scientific name** (like *Cardinalis cardinalis*) and has a fold-out **🔍 How to ID it** box: 📏 size (inches, compared with a House Sparrow, robin, Rock Pigeon or crow), ♂♀ male, female & young, 👯 look-alikes and how to tell them apart, and 👀 where to look (`BIRD_ID`; sizes from All About Birds). Each card also has 2 field marks, a 🔊 call, a 📅 chart of when the bird is easiest to spot in Texas, a ✏️ Draw it button, and an All About Birds link. Search box plus habitat filters (🏡 Backyard, 💧 Water, 🌾 Fields & Sky, 🌙 Night). **📖 Pages:** 12 birds a page, with big ◀ Back / Next ▶ buttons and page numbers above and below the cards (⬅️ ➡️ arrow keys flip pages too). Search and the habitat filters start again at page 1. Winter-only and summer-only birds have a ❄️ / ☀️ *visitor* tag under their name. The birds people see most in Texas **this month** come first (the Checklist uses the same order), and the order changes by itself every month (`/api/this_month`) | `/api/birds`, `/api/photo`, `/api/season` (iNaturalist sightings by month ÷ all Texas bird sightings, so busy months don't skew it) |
| 📷 Photo ID | First pick **📷 A real bird**, **✏️ My drawing** or **❓ Something else**, then upload a picture (or try a sample). *Real bird:* Pip names **any** bird (not only Bird Book birds; it gets the ~320 North Texas species as a hint), says how sure it is and what clues it used, says whether the bird lives in North Texas, and offers to tick it off the checklist. *Drawing:* Pip says which species it looks like, gives a 0–100 looks-like score, what you got right and one tip. *Something else:* Pip describes the picture, and still spots any bird in it. Sample photos and drawings don't count toward badges | `/api/identify` (`kind` = bird / drawing / other) → Gemini vision (JSON answer); `/api/sample_photo` |
| 🎯 Bird Quiz | 4 modes: 📸 real photos (10 questions), 🎨 cartoons (10), 🔊 sounds (8 real recordings), and **🎲 Mix it up** (Nov 3): 10 questions picked from 12 kinds: 📏 how big (dropdown), 🏞️ which habitat, 🗓️ which season (dropdown), ⌨️ type the name (cartoon or photo; small typos are fixed to the closest Bird Book bird, "hawk" asks *which* hawk, and way-off answers like "pizza" aren't guessed), 📸 name it (dropdown), 🔢 put it in order (smallest to biggest, or the life cycle with real photos; drag or ⬆️⬇️), ♂️♀️ male or female (real photo), 🤔 true or false (comes up twice as often), ⚖️ which is bigger, 🔍 field marks. Shows score, streak and best score. Every perfect 8/8 Sound quiz counts toward the 👂 Owl Ears badge | `/api/quiz_photo` (CC-licensed Texas photos), `/api/sex_photos`; `MIX_KINDS`, `guessBird()` |
| ✏️ Draw Birds | Beginner step-by-step drawing guide for any Bird Book bird, made from its cartoon: 1 body → 2 head → 3 tail & wing → 4 eye & beak → 5 legs → 6 colors & markings. Each step is a pencil sketch with the new part in **blue**, and the last one is in full color. "Check my drawing" jumps to Photo ID | browser only (each part of a cartoon is tagged `data-step`) |
| 🧩 Bird Puzzle | 3 puzzles (any 5 solved = 🧩 Puzzle Pro). **🖼️ Mystery Bird:** a bird picture (real photo or cartoon) is cut into 3×3, 4×4 or 5×5 scrambled tiles. Tap two tiles to swap them; tiles in the right spot get a ✅. "Hold to peek" shows the whole picture. Counts swaps and time. **♂️♀️ Male & Female** (Nov 3): 3, 4 or 5 males (real photos, named) on the left, their females (mixed up, unnamed) on the right. Click a male, then a female, and a line is drawn; ✅ Submit turns lines green or red-dashed, then fix the red ones or 👀 show the answers (no badge credit). Only the 18 birds in `SEXES_DIFFER`, where males and females look clearly different. **🥚 Life Cycle** (Nov 3): put Egg, Hatchling, Nestling, Fledgling and Adult around a circle with clockwise arrows (any starting spot counts). Each round is ONE bird (American Robin, Eastern Bluebird or Barn Swallow) with real photos of every stage, hand-picked on Nov 3 (`LIFE_PHOTOS`), because iNaturalist only tags egg / juvenile / adult | browser `<canvas>`; photos from `/api/quiz_photo`, `/api/sex_photos` (iNaturalist "Sex" annotations, grown-ups only) |
| ✅ Checklist | 🎬 Demo: tick off birds you've spotted. 💾 Normal: tap **👀 I saw one!** for every sighting (counts like "Seen 3×"), saved to your account. Progress bar plus "different birds spotted" and "sightings in all" | `/api/sighting`, `/api/sighting/undo` (Normal only) |
| 🐦 Bird Count | A **live birding event** a parent starts in 👪 Manage Accounts (30 minutes, 1 or 2 hours, 1 or 2 days, or **Something else…**: type a number and pick seconds, minutes, hours or days, from 30 seconds up to 7 days; one at a time; a parent can end it early). While it's on, every 💾 Normal-mode player's sightings count (from this tab or ✅ Checklist). To log a bird here, **type a few letters or what it looked like** ("cardnal", "red crest", "duck green head", "hummer") and pick from the birds that pop up (with their cartoons; ⬆️⬇️ and Enter work too). Spelling mistakes and nicknames are OK (`findBirds()`, `FIND_NICKNAMES`). **Score = different birds** logged during the count, more sightings breaks a tie, and kids with the same score share a place. A live leaderboard and a **chat about birds**: 🧐 Pip checks every message before anyone sees it, sends only bird messages, makes them kid-friendly in the kid's own voice, and takes out names, schools, streets, links and phone numbers (a message asking to call or meet up isn't sent). Messages Pip didn't send are explained only to the sender, and the text stays in the box to fix. When it ends: 🥇🥈🥉 badges for the top 3 and 📋 Bird Counter for everyone who logged a bird. The menu shows a red **LIVE** tag. **It clears itself:** results stay up for an hour after the count ends, then the page goes back to "No Bird Count right now" and the chat is deleted. **📜 History of Bird Count** (a dropdown under the count) lists the last 20 counts: name, date, how long, players, different birds, sightings, the most-logged bird and the 🥇🥈🥉 winners (`/api/count/history`). 🎬 Demo visitors can watch but not join | `/api/count` (checked every 4 s while the tab is open), `/api/count/chat` (one message every 4 s; Pip uses the fast `FAST_MODELS`), `/api/parent/count/start`, `/api/parent/count/end` |
| 📰 Events & News | **Real bird events near you**, soonest first, up to 3 months ahead: bird walks, bird counts (like the Christmas Bird Count), Bird Bingo and family programs at the **Trinity River Audubon Center** (Dallas) and **Dogwood Canyon Audubon Center** (Cedar Hill), read live from audubon.org (yoga and tree walks are left out), plus the **Heard Museum's Second Saturday Bird Walks** (McKinney, Sep–Jun, 8 AM, worked out from its schedule, marked "check the page before you go"). Pick a town (Plano, Allen, Frisco, Dallas… 18 towns) or 📍 Near me, a distance, and "Family & kids only". Each event shows when, where, how far away, and a link to its real page. **🗞️ Bird news:** Google News headlines about birds around DFW from the last 30 days; Pip keeps only kid-friendly stories about real birds (no Eagles football or Larry Bird!) and adds a one-sentence kid summary | `/api/events` (cached 6 h), `/api/news` (cached 3 h). Distances are worked out in the browser, so 📍 Near me never leaves your computer |
| 📺 Showtime | **1 live bird cam + 6 random clips**, picked from 29 Cornell Lab / Nat Geo Kids videos and a new mix on every refresh. Deleted or non-embeddable videos are hidden automatically | `/api/videos` (YouTube oEmbed check) |
| 🏆 Prizes | 20 badges, easiest first. New on Nov 3: 🔬 **Bird Researcher** (read a 🔎 Research page all the way down to ✍️ My report) · ❄️ **Winter Visitor** / ☀️ **Summer Visitor** (spot a winter-only / summer-only bird; `WINTER_VISITORS`, `SUMMER_VISITORS`, picked from the season data) · 🌙 **Night Owl** (all 3 night birds) · 💧 **Water Watcher** (5 water birds) · 🔥 **7-Day Streak** (log birds 7 days in a row, 💾 Normal only). The older ones: Hatchling Spotter (1 bird) · **Photo Detective** (1 Photo ID) · Fledgling Birder (5 birds) · **Puzzle Pro** (5 puzzles) · **👂 Owl Ears** (5 perfect 8/8 Sound quizzes) · **Quiz Whiz** (a best score of 8+) · **🎨 Master Artist** (10 *different* Bird Book birds drawn with a looks-like score of 60+) · Flock Leader (15) · Master Birder (30) · ChirpQuest Legend (all 95), plus 4 🐦 Bird Count badges (💾 Normal): 📋 Bird Counter (logged a bird in a count) · 🥉 Bronze · 🥈 Silver · 🥇 Gold Spotter (3rd, 2nd, 1st place) | `/api/prizes` |
| ❓ How can I help? | For new visitors (like friends using an ngrok link). **Pip's cartoon** with a speech bubble, **📖 How to use ChirpQuest** (a short guide to the menu and 🎬 Demo vs 💾 Normal), **💬 Ask Pip about the website** (Pip only explains how ChirpQuest works; bird questions go to 💬 Ask Pip; gibberish gets a "re-chirp" answer without using Gemini), **🛡️ Bird safety** (a paragraph on keeping birds safe and keeping yourself safe), **📜 A little history of ChirpQuest** (a timeline from Aug 27 to now, then-and-now numbers: 16 → 95 birds, 5 → 20 badges, and a table of Pip's Gemini models, the 6 sections then vs. the 13 now, fun facts (Hana started building it at age 11, with help from her parents and AI helpers like Claude and other AI models; Pip is based on Hana's pet cockatiel, Krish; the colors are Hana's favorite color scheme; the rainbow-wing first logo; Ravi the Raven), and pictures of the first Pip, the first logo and the first "potato" cartoon birds from Aug 2026, served from `history/` by `/history/<name>`; Pip is based on a real cockatiel!), **🎬 Show me the demo tour** (a big Pip sits on the left, just right of the menu, and explains every section in a speech bubble: ChirpQuest opens each section and its menu button glows. In the **"Your turn!"** steps (make an account, see a real photo, hear a call, open 🔍 How to ID it, flip a Bird Book page; the glow always finds whichever bird is first, and the tour starts the Bird Book at page 1) everything except Pip, the bubble and one glowing button goes dull, and you click it to try it, or press ⏭ Skip this step. ◀ Back, Next ▶, ✖ Stop or Esc; sections a grown-up turned off are skipped; `TOUR` in the code), and **💡 How can we improve?** (send the ChirpQuest team an idea; links, emails and phone numbers are cut out; one idea a minute per browser and at most 200 a day). Ideas show up only for the 👑 team in 👪 Manage Accounts → 💡 Ideas from players, where they can be deleted. Always on (parents can't turn it off, like 🏠 Welcome) | `/api/help_chat` (Pip's guide is `HELP_GUIDE`), `/api/feedback`, `/api/parent/feedback` (+ `/delete`) |

**Menu order** (Hana's): Welcome, Ask Pip, Bird Book, Checklist, Photo ID, Bird Quiz, Bird Puzzle, Draw Birds, Showtime, Events & News, Bird Count, Prizes, How can I help?. Only **How can I help?** has a NEW tag (Nov 3: the others aren't new anymore). 🔎 Research has no menu button; it opens from the Bird Book.

Tabs have their own links, for example `http://127.0.0.1:5000/#quiz`.

**🎬 Demo / 💾 Normal switch** (small, at the top right of every page; remembered by each browser; starts in Demo):

| | 🎬 Demo (for showing people) | 💾 Normal |
|---|---|---|
| Account | Not needed | **Username + password** (👤 button at the top right) |
| Checklist, quiz, Photo ID and puzzle progress, so the badges | Kept only in the open page: reset every time you **refresh** | Saved to your account on the ChirpQuest server |
| ✅ Checklist | Tick and untick boxes freely | **👀 I saw one!** Every tap is one more sighting ("Seen 3×"), so you can log the same bird again and again. A wrong tap can be undone for 2 minutes |
| Bird Book & Checklist order | Most seen in Texas this month | Same, **plus the birds you saw most this month** (see below) |
| 💬 Pip knows | The Bird Book (which 95 birds are in it) | The Bird Book **and** your sightings and badges ("Which birds haven't I seen yet?") |
| Bird of the Day (random, any North Texas bird) | A new random bird on every refresh | A random bird that stays the same all day (the date is the random seed) |
| ⏱️ Daily time limit | None | Whatever a parent set in Manage Accounts |
| Live bird sightings, facts, videos | Live in both modes | Live in both modes |

**Accounts** (`/api/account/*`): sign up, log in, log out, change username, change password. Usernames are 3–20 letters, numbers or `_`; passwords are 6+ characters. Passwords are stored only as salted hashes (Werkzeug's scrypt), 5 wrong passwords in 5 minutes make that username wait, and changing a password logs that account out everywhere else. Everything is saved in `chirpquest_accounts.db` (SQLite, next to `chirpquest.py`, git-ignored). Kids can't delete accounts; only the ChirpQuest team can.

**👨‍👩‍👧 Families** (so parental controls work when ChirpQuest is shared through ngrok): any grown-up can make a family in 👪 Manage Accounts → 🏠 New family? (a family name + its own parent password). They get a **6-character family code** (like `G4DA2L`), and kids join by typing it when they sign up, or later in 👤 → 👨‍👩‍👧 Join a family. A kid can be in one family and can't leave by themselves. Each family's parent unlocks Manage Accounts with their family name + parent password and **only sees their own kids** (`/api/family/*`, `/api/account/join_family`).

| In 👪 Manage Accounts | 👨‍👩‍👧 Family parent (own kids only) | 👑 ChirpQuest team (main password) |
|---|---|---|
| See accounts | Their kids | Every account and family |
| ⏱️ Time limit, 🚫 Sections, 🏅 Badges, 🔒 Lock screen, 🔑 New password | ✅ | ✅ |
| 🚪 Take a kid out of a family | ✅ | ✅ |
| 🗑️ Delete an account | ❌ | ✅ |
| 🐦 Start or end a Bird Count | ❌ | ✅ |
| Give a family a new parent password, or delete a family (its kids keep their accounts) | ❌ | ✅ |

**👪 Manage Accounts** (grown-ups only; the link is in the 👤 window) lists the accounts (birds, sightings, minutes played today) and lets a grown-up:
- set a **⏱️ daily time limit**: type the minutes (anything under 30 becomes 30, the most is 24 hours), or pick **Unlimited**;
- **🐦 Bird Count** (ChirpQuest team only): start one for every player (name + how long), or end it early;
- **🚫 Sections:** turn off parts of ChirpQuest for one kid (Ask Pip, Bird Book, 🔎 Research, Checklist, Photo ID, Quiz, Puzzle, Draw, Showtime, Events & News, Bird Count, Prizes). They show a 🔒 in the menu and won't open, and the server blocks them too. 🏠 Welcome always stays on;
- **🏅 Badges:** take away a badge a kid didn't really earn (only badges they've reached can be ticked), or give it back. A taken-away badge shows "🚫 Taken away by a grown-up" and stays locked, even if the kid keeps logging birds, until a parent gives it back. Pip knows about it too;
- **🔒 Lock screen:** pause one kid's ChirpQuest with a message (up to 200 characters, like "Dinner time! 🍝"). Their page checks every 10 seconds, so the lock shows up quickly, and it stays until a parent presses 🔓 Unlock screen;
- give a new password to a kid who forgot theirs;
- delete an account and all of its progress (ChirpQuest team only; it asks once more first).
It locks again when you close it, or after 15 minutes.

Parent rules (sections, lock, badges) and time limits only count in **💾 Normal mode**, for **the account they were set for**. 🎬 Demo mode and every other kid's account work like normal (`/api/my_controls`, `/api/parent/controls`).

**🧐 Pip checks every sighting:** if a kid logs a bird that's almost never in Texas this month (this month *and* the months just before and after have under 2% of the sightings of its best month, like a Painted Bunting in January), Pip looks up iNaturalist sightings near DFW from the last 30 days. If at least 3 people reported one, it counts, with a "Wow, rare find!" note. If not, Pip blocks it and says when that bird is usually seen, and suggests 📷 Photo ID. Birds arriving or leaving (like Harris's Sparrows in late October) are never blocked. Works for 🎬 Demo ticks and 💾 Normal sightings (`/api/sighting_check`, `pip_sighting_check()`).

**⏱️ Time limits:** while someone is logged in and the page is showing, each minute counts toward today's limit (`/api/playtime`; two open tabs still count only once). The top bar shows "⏱️ 25 min left today", with a warning at 5 minutes. When time's up, a "Time's up for today" screen covers that kid's 💾 Normal mode until tomorrow or until a parent gives more time (then press 🔄 Check again). Sightings, saving progress, Pip and the Bird Count chat are blocked on the server too. 🎬 Demo mode isn't timed.

**Order in 💾 Normal mode:** each bird gets its Texas season score for this month (0 to 1; 1 = the most-seen bird in Texas) plus up to **0.5** for how often *you* logged it in this month (`KID_SIGHTING_WEIGHT`). So the very common birds stay on top, but in the rest of the list, where season scores are close together, the birds you really see move up. A bird that's common in Texas this month but never shows up near you slowly gets passed by birds you do see. Example from testing: a Cattle Egret ranked #61 by season, logged 6 times, moved to #7. The order updates when you open the Bird Book or Checklist.

**More Pips:** a calm Pip stands on top of the question box in 💬 Ask Pip (on the left; the quick questions sit to his right) and on top of the 🔍 Identify! button in 📷 Photo ID (he may slightly overlap the photo) (people are busy there, so he mostly stays still: he blinks often, his crest and wing go up and down very slowly, and only very, very rarely his crest lies down; `.pip-calm`). During a 🐦 Bird Count, a Pip next to Top spotters cheers whenever a bird is logged (crest up, wing up, then back to normal, no confetti) with a speech bubble like "Great spot! You logged a Northern Cardinal!" (`pipCheer()`). **Pip** sways his crest, and once in a while (about every 7 seconds) it pops up high and goes back down; every few seconds his wing gives a tiny shake. At the end of the 🎬 demo tour Pip celebrates: both wings up, eyes closed (^ ^), crest nice and high, and confetti pours across the screen. **Pip** is drawn in the same cartoon style as the Bird Book birds: a gray cockatiel with a swaying yellow crest (a triangle with a straight front edge and a notched back edge), a yellow face, orange cheeks and a white wing patch. Click Pip on the Welcome page to jump to 💬 Ask Pip, where Pip introduces himself and suggests things to try.

**🎉 Bird holidays:** on a bird holiday, Pip's banner on the Welcome page changes to "Happy *holiday*!" with a fun message, confetti, and a real photo of a matching bird from iNaturalist (a curated, Creative-Commons photo with the photographer's credit). On other days the banner shows how many days until the next bird holiday. Preview any day by adding `?date=` to the address, for example `http://127.0.0.1:5000/?date=2027-05-31`.

| Holiday | When | Photo |
|---|---|---|
| 🐦 National Bird Day | Jan 5 | Northern Cardinal |
| 🐧 Penguin Awareness Day | Jan 20 | penguins |
| 📋 Great Backyard Bird Count | the 4 days ending on Presidents' Day (Feb) | Carolina Chickadee |
| 🐤 World Sparrow Day | Mar 20 | sparrows |
| 🎨 Draw a Bird Day | Apr 8 | Painted Bunting |
| 🐧 World Penguin Day | Apr 25 | penguins |
| 🌅 International Dawn Chorus Day | 1st Sunday of May | Northern Mockingbird |
| 🦢 World Migratory Bird Day | 2nd Saturday of May **and** of October | Sandhill Crane |
| 🦜 World Parrot Day | May 31 | Monk Parakeet (wild in Dallas!) |
| 🦅 American Eagle Day | Jun 20 | Bald Eagle |
| 🦉 International Owl Awareness Day | Aug 4 | Barred Owl |
| 🧹 International Vulture Awareness Day | 1st Saturday of September | Turkey Vulture |
| 🎄 Christmas Bird Count | Dec 14 – Jan 5 | Northern Cardinal |

**Minor bird days** don't take over the banner and have no photo. They just add a small line under Pip's message, "🎈 Today is National Pet Bird Day!", in place of the countdown. If a minor day falls on a major one, the line says "Today is also …".

| Minor day | When |
|---|---|
| 🦅 National Save the Eagles Day | Jan 10 |
| 🌻 National Bird-Feeding Month | all of February |
| 🐦 Bird Day (the first one was in 1894) | May 4 |
| 🌺 National Hummingbird Day | 1st Saturday of September (same day as Vulture Awareness Day) |
| 🏖️ World Shorebirds Day | Sep 6 |
| 🦜 National Pet Bird Day | Sep 17 |

To add a holiday, add one entry to `BIRD_HOLIDAYS` in `chirpquest.py` (add `"major": False` for a minor one).

**The 95 birds:** Northern Cardinal, Blue Jay, Northern Mockingbird (Texas state bird), Scissor-tailed Flycatcher, Mourning Dove, Carolina Chickadee, Eastern Bluebird, Greater Roadrunner, Red-tailed Hawk, Red-bellied Woodpecker, Great Blue Heron, Great-tailed Grackle, American Robin, Tufted Titmouse, Ruby-throated Hummingbird, Barred Owl, Painted Bunting, American Goldfinch, House Finch, Carolina Wren, Cedar Waxwing, American Crow, Red-winged Blackbird, Eastern Phoebe, Killdeer, Mallard, Great Egret, Belted Kingfisher, Turkey Vulture, Eastern Screech-Owl, Purple Martin, Yellow-rumped Warbler, European Starling, House Sparrow, White-winged Dove, Downy Woodpecker, Northern Flicker, Great Horned Owl, Cooper's Hawk, Red-shouldered Hawk, American Kestrel, Snowy Egret, Green Heron, Wood Duck, Northern Shoveler, Canada Goose, American Coot, Double-crested Cormorant, Ring-billed Gull, Barn Swallow, Eastern Meadowlark, Brown Thrasher, Dark-eyed Junco, Western Kingbird, Indigo Bunting, Brown-headed Cowbird, Chipping Sparrow, White-crowned Sparrow, Harris's Sparrow, Song Sparrow, White-throated Sparrow, Lark Sparrow, Savannah Sparrow, Dickcissel, Loggerhead Shrike, Northern Bobwhite, Upland Sandpiper, Spotted Sandpiper, Least Sandpiper, Greater Yellowlegs, Black-necked Stilt, American Avocet, Wilson's Snipe, Rock Pigeon (Rock Dove), Black-bellied Whistling-Duck, American White Pelican, Pied-billed Grebe, Blue-winged Teal, Bufflehead, Ruddy Duck, Cattle Egret, Yellow-crowned Night Heron, Mississippi Kite, Black Vulture, Osprey, Northern Harrier, Eurasian Collared-Dove, Blue-gray Gnatcatcher, Ruby-crowned Kinglet, Bewick's Wren, Yellow-bellied Sapsucker, Hermit Thrush, Summer Tanager, Cliff Swallow, Great Crested Flycatcher.

To add a bird, add one entry to `TEXAS_BIRDS`: its iNaturalist scientific name, colors for the cartoon (`art`) and a backup made-up call (`call`). The photos, real sounds, facts, season chart, map pins, drawing guide and quiz all work for it automatically.

**About the sounds:** every 🔊 button plays a **real recording**, picked at random from the bird's 6 best-rated Creative-Commons recordings on iNaturalist (`/api/sound`). The server passes the audio through (`/api/sound_file`), because a browser may only analyze audio from its own website, and the spectrogram analyzes exactly what's playing. Playback is capped at 10 seconds and loudness is evened out, and the recordist is credited under the spectrogram and in a small corner note. In the quiz's Sound mode the note doesn't name the bird. If a recording can't load (for example offline), ChirpQuest falls back to its old made-up Web Audio call for that bird. Pip's whistle is still made-up.

**Gemini models** (`GEMINI_MODELS`) are tried in order: `gemini-3.6-flash` (about 3 s), then `gemini-3.1-flash-lite` (about 1 s), then `gemini-3.5-flash-lite` (about 1 s), and last `gemini-3.8-flash` (the newest, but it didn't answer within 40 s when timed on Nov 8). If one is busy (503), gone (404) or slow, the next one is tried. Pip's chat and Photo ID use these. Quick jobs (checking a Bird Count message, picking news, the background fact writer) use the fast `FAST_MODELS` (`gemini-3.1-flash-lite`, `gemini-3.5-flash-lite`, `gemini-flash-lite-latest`, then `gemini-3.6-flash`; each model has its own free limit). When the saved facts are missing or over 12 hours old, the fact writer can use up the free per-minute limit for about a minute, so Pip may say "try again in a minute".

**Pip's backup answers** (`FALLBACKS`, written by Hana) are used when Gemini can't answer, picked by what went wrong: 😵 *something went wrong* (Google busy, internet trouble): "Something ruffled my feathers…", "I have to go grab some of my bird books…"; 🤔 *Pip didn't understand* (gibberish like "asdfgh" never even goes to Gemini, or Gemini sent back nothing): "Could you chirp it out loud and clear?", "Could you try re-chirping that message?"; 😴 *out of free uses* (429 on every model): "Pip isn't feeling very well…", "I'm going on a little vacation…", "time for me to sleep", "I need some flock time!". A plain "hi" still gets a real hello.

**Being polite to iNaturalist:** every iNaturalist request goes through `inat_get()`, which sends at most one request per second (iNaturalist asks apps to stay around 60 a minute) and waits and retries if iNaturalist answers "429 too many requests". Background jobs pause 1.5 s between calls so the map stays fast. Season data is saved to `season_cache.json` (git-ignored) for 30 days, so restarting the website doesn't download it all again.

**Data sources (all free, no extra keys):** iNaturalist API (photos, sightings, seasons), Wikipedia API (facts), Open-Meteo (weather), OpenStreetMap tiles, YouTube embeds (`youtube-nocookie.com`), audubon.org's Texas events calendar, the Heard Museum's bird-walk page, Google News search (RSS).

## Versions
| File | Date | What changed |
|---|---|---|
| `old_versions/chirpquest_v1.py` *(was `app.py`)* | Aug 27 | First version. 10–50-word answers, 400-token limit |
| `old_versions/chirpquest_v2_demo.py` *(was `demo chirpquest.py`)* | Sep 5, 8:33 pm | New Pip personality (patient expert, 2–4 complete sentences, says "still learning" instead of guessing), 800 tokens, mascot eye-blink fix |
| **`chirpquest.py`** *(was `Chirpquestbrd.py`)* | Oct 24 | **Current.** 95 birds, Owl Ears badge, live map refresh, with cartoon art, real recorded calls, Draw Birds guides, Photo ID for photos/drawings/anything, live map, Wikipedia facts, Photo ID, Bird Quiz, spectrogram, birding weather, season charts, shuffled videos + live cam, Gemini model fallback list. *From the Sep 5, 9:59 pm version:* Retries on server/network errors (500/502/503/504, timeouts), detects cut-off replies (`MAX_TOKENS`), 2048 tokens, 30 s timeout, fallback replies match whole words only (so "this" no longer matches "hi") |

All three share the same `.env`.

## Code review notes
- Good: clear numbered sections, API key rotation, photo caching, safe fallbacks when Gemini fails, and kid-safe instructions in the system prompt.
- ✅ *(fixed Oct 24: chat and all API text now use `textContent` / `esc()`)* ~~Chat messages are inserted into the page as raw HTML~~ (`innerHTML += \`…${text}…\``). Typing `<b>hi</b>` shows bold text, and a Gemini reply containing HTML would be rendered too. Use `textContent` for the message text.
- ✅ *(fixed Oct 24: now `log.debug`)* It logged the **full Gemini response** on every chat (`Gemini raw response: …`). That's useful while debugging, but noisy. Lower it to `log.debug`.
- `debug=False`, because the app gets shared through ngrok.
- `load_dotenv=False` in `app.run()` was a workaround for the empty `dotenv.py` file (now deleted). It's harmless, because the script loads `.env` itself.
- The website page is in `web/` (`index.html`, `style.css`, `app.js`). ChirpQuest joins them into one page when it starts, so restart it after changing them.

## To-do

### ✅ Before we start next time
1. Get the latest code: `git pull` (or clone the repo again).
2. Make sure `04_ChirpQuest/.env` exists and has a working `GEMINI_API_KEY` (and the backup `GEMINI_API_KEY_2`). Test the keys first; if one is broken, get a new one at <https://aistudio.google.com/apikey> and change it **only in `.env`**, never in the code.
3. Run it: `python 04_ChirpQuest\chirpquest.py` and open <http://127.0.0.1:5000>.

### 🎯 Next up (updated Nov 14, 2026)

**🔥 Fix first: from the 💡 idea box** *(Nov 6–7, 2026: Hana testing from about an hour away, plus ideas from other people, mostly typed in by Hana)*
- **🖼️ Icons on other devices:**
  - 🧪 *Built Nov 8; test it on an Apple device.* The browser tab's icon wasn't Pip's face there; it showed the iNaturalist bird. ChirpQuest only had an SVG icon, which Apple's Safari doesn't use, so it now has a picture one too (`chirpquest_icon.png`).
  - The emoji icons look wrong on Apple devices ("make no sense"). Hana wants them removed; decide which ones and what replaces them.
  - ✅ *Built Nov 14.* **Checklist:** each bird was marked with an emoji that didn't show what the bird looks like. Now every bird shows its own cartoon face (`birdFace()`, the same close-up as the map pins), in both 🎬 Demo and 💾 Normal mode.
- **🐢 Pip's speed, key limits and budget:**
  - ✅ *Fixed Nov 8.* Pip took forever to answer. `gemini-3.8-flash` was tried first and didn't answer in 40 s, so the fast models go first now (a test answer took 4.5 s).
  - Protect the API keys when lots of people use ChirpQuest at once. The keys already stay on the server; the next step is saving answers so many visitors don't use up the free limit.
  - Set a budget for the project (a grown-up's decision).
- **📷 Photo ID:** a photo of a **Turkey Vulture toy** was identified as a cockatiel. Find out why, and check whether Photo ID does better with a smarter model than the fast one chats now use first (the order changed on Nov 8).
- **♂️♀️ Male & Female puzzle:** 🧪 *Improved Nov 8; play some rounds to check.* In some rounds the females looked almost exactly like the males, which made it too easy. 5 birds were removed from `SEXES_DIFFER`. If it still happens, the photo's male/female tag on iNaturalist might be wrong, so write down which bird.
- **📍 Sightings map dates:** ✅ *Fixed Nov 8.* A sighting checked "today" had been seen about two days earlier. Pins now say "Seen 2 days ago (Nov 5)", and the **Today** button no longer includes yesterday. (People often post sightings days later, and **This week** shows the last 7 days.)
- **✏️ Draw Birds picker:** ✅ *Fixed Nov 8.* The bird list was way too long. There's now a search box that forgives small typos, and the birds people see most this month come first.
- **📺 YouTube didn't work at the other location.** 🧪 *Improved Nov 8; test it there.* The cause isn't known yet. Video frames now send YouTube the information its embeds can rely on, and every video has a "Watch on YouTube" link. If that network blocks YouTube, the link won't help either, so then show a friendly message.

**🚨🚨🚨 TOP PRIORITY: 🧹 Code cleanup. A VERY, VERY, VERY, VERY, VERY, VERY, VERY, VERY, VERY MAJOR THING! 🚨🚨🚨** *(added Nov 3, 2026; made top priority Nov 6, 2026)*
- **Do this before anything else on this list.** Make the code as short as possible with **exactly the same features and no changes for the user at all**. More important than fewer lines: changes that make ChirpQuest **faster and more efficient**.
- ✅ **First pass, done Nov 8:**
  - The website page moved out of `chirpquest.py` into `web/index.html`, `web/style.css` and `web/app.js`, so `chirpquest.py` went from 7,786 to about 4,200 lines. The joined page was checked to be identical.
  - VS Code's 25 red problems are gone. None of them were crashes: 4 were VS Code using the wrong Python, and the rest were false alarms.
  - The page is sent squeezed (270 KB → 77 KB), and a returning visitor doesn't download it again unless it changed. Big JSON answers are squeezed too.
  - Fun facts are saved in `fact_cache.json`, so restarting doesn't use up Gemini's and Wikipedia's limits making them again.
- ✅ **Second pass, done Nov 8:** the bird lists moved to `chirpquest_birds.py` (`chirpquest.py` is now about 3,400 lines), and repeated code got short helpers (`getJSON`, `$$`, `_tries_error`, `NOT_REAL_KEYS`).
- ✅ **8 new red errors in VS Code, fixed Nov 8:** a helper from the second pass had the same name as the existing `_too_many_tries(username)`, so too many wrong passwords would have crashed the page instead of showing the "wait a few minutes" message. It's renamed, and the test now tries too many wrong passwords. Red marks in VS Code aren't always false alarms, so check them before pushing!
- **Still to do:** a scan found almost no dead code, so the total number of lines has barely dropped. Next ideas: find more repeated code in `web/app.js`, and save answers so fewer iNaturalist and Gemini requests are needed.

**🎂 Selectable age** *(first version built Nov 8, 2026)*
- ✅ Pick an age (6 to 13+) at the top of the page. Pip's chat, Help chat and report tips match it (`age_note()`). Kids 8 and under get 3 quiz choices instead of 4, and 🎲 Mix it up skips its 3 hardest kinds of questions (`HARD_KINDS`).
- The age is saved only in that browser (so kids sharing a computer share it). Gemini only gets a rough group, never the exact age.
- ✅ *Nov 14:* Pip's instructions (Help, facts, news, research, Bird Count) now say kids aged 6 to 13 instead of "8 to 12".
- **Next:** save it per account, and use it in more places.

**🐦 Pip's new moves and front view** *(Nov 8, 2026)*
- ✅ Hana's 7 picks are built as a **Pip buddy** that pops up in the corner (`pipReact()`, in `web/app.js`): 🐤 hop (right answer), 🤔 curious tilt (reading your question), 🎵 sing (bird call), 😴 nap (out of free uses, or 3 minutes with nobody around), 💃 victory dance (new badge), 👍 nod (puzzle finished), 🪽 flap (new section).
- **Next: front-view Pip.** Hana chose **Swoop crest, with tweaks** (from the private chooser page: <https://claude.ai/artifact/Fbkp3A4i4h5qaWhaXS5DKU>). Hana will say which tweaks, and then we decide where the front-view Pip goes.
- **Voice ideas for later:** chirpy Pip babble made in the browser (Hana's helper's favorite), a 🔊 button using the browser's voice, Piper (free, runs on the computer), Google Cloud or ElevenLabs (a grown-up's account, may cost money), or recording a real voice.

**1. 🌐 Sharing with friends: VS Code ports, not ngrok** *(decided Nov 6, 2026)*
- **ngrok isn't needed anymore.** Hana uses **VS Code's Ports panel → Forward a Port → 5000**. It works well and is much easier. (Microsoft Defender also blocked the ngrok download on Nov 3.)
- Who can open it: right-click the port → **Port Visibility** → **Private** (only you, signed in) or **Public** (anyone with the link).
- **Still to check:** the "main password only works on this computer" rule was written with ngrok in mind. Try it through a forwarded link and make sure the main password is refused there. The code's notes also still say "ngrok"; tidy them in the cleanup.

**2. 🐦 More birds**
- Keep adding common North Texas birds (95 now). Check each one's sighting count near DFW first, and only add non-native birds if they're *extremely* common.
  - Already checked, but seen less often: Inca Dove (~440 sightings near DFW), Chimney Swift (~340), Horned Lark (~70).
  - Ideas to check: Gadwall, American Wigeon, Northern Pintail, Lesser Scaup, Snow Goose, Little Blue Heron, Black-crowned Night Heron, White Ibis, Neotropic Cormorant, Franklin's Gull, Forster's Tern, Red-headed Woodpecker, Ladder-backed Woodpecker, Eastern & Spotted Towhee, Orange-crowned Warbler, Common Yellowthroat, Barn Owl, Wild Turkey.
- New birds also need a `BIRD_ID` entry (🔍 How to ID it) and, if they only visit in winter or summer, a spot in `WINTER_VISITORS` / `SUMMER_VISITORS`.
- **Maybe:** a "My Research Notebook" where kids save facts and notes from 🔎 Research, then print them as a one-page report for school.

**3. 📜 The history of ChirpQuest** *(updated Nov 6, 2026)*
- Hana says the **📜 A little history of ChirpQuest** card on ❓ How can I help? is great just where it is, so it needs no other improvements.
- 🦴 **Fossil messages** (Hana's real early messages) were added to the history card on Nov 8.
- **Later: add more photos**, like the things around the house that ChirpQuest was based on, and Krish, the real cockatiel Pip is based on.
- **Add more people who helped** (Hana will give the names; first names only).
- Added Nov 6 to 🤫 Did you know?: the bird sightings map happened by accident! Hana asked for a "map" when she meant a "migration map". (A real migration map is still coming: see #15.)
- The oldest early message Hana has found so far is her complaining that Ravi the Raven was "just not working out".

**🐦 Pip: more animations and a voice** *(added Nov 3, 2026; Hana's next project after the code cleanup!)*
- **Make more Pip animations.** Hana's rule, from the early days: before anyone says an animation looks good, **actually look at it running on the page**. (Once, animations were called "pretty good" when Pip was really a black blob!) Hana decides if Pip looks cute and chibi.
- **Add a voice** for Pip.

**4. 📚 Books on birds** *(added Nov 3, 2026)*
- Books on birds, written by Hana. The first one: **bird brains**. Hana has been doing lots of research on bird intelligence and planned to write a small passage about it, but it could turn into a book in ChirpQuest. *(Nov 6: not started yet.)*
- **📚 A temporary library for now:** add a library section with starter passages until Hana writes the real paragraphs, the same way the 📜 history card got started. Hana's own writing replaces the starter text later.

**5. 📧 Ideas by Gmail** *(built Nov 3, 2026: just needs the Gmail lines in `.env`)*
- Every 💡 How can we improve? idea is saved in ChirpQuest (read it in 👪 Manage Accounts with the 👑 main password) **and** emailed to the team's Gmail, sent from that Gmail to itself (`_email_idea()`), so the address never shows on the website.
- To turn it on, a grown-up adds `GMAIL_ADDRESS=` and `GMAIL_APP_PASSWORD=` to `.env` (see `.env.example`). The app password is a 16-letter password made at <https://myaccount.google.com/apppasswords> (needs 2-Step Verification), **not** the normal Gmail password. Never paste it into a chat or the code. Without those lines (or if Gmail says no), ideas are still saved; the terminal says "📧 Couldn't email the idea".

**6. 🤖 Train our own AI model** *(added Oct 30, 2026)*
- Make ChirpQuest's own AI, so it needs less (or no) Gemini key. Ideas: a **bird photo or bird sound recognizer** for the Bird Book birds (start with Google's Teachable Machine, no code), or a tiny model written from scratch in Python. Small models train on this PC; bigger ones can use a rented GPU (Google Colab, RunPod), set up by a grown-up.

**✅ Fix time limits** *(added and fixed Nov 14, 2026)*
- Hana's note: "Fix time limits". The minutes weren't being counted, so the clock never ran out. The Nov 13 code cleanup made the once-a-minute check-in arrive as a "how much is left?" question instead of "count this minute" (`getJSON` dropped its second part). Now each minute counts again, the chip counts down ("⏱️ 1 min left today"), and the ⏰ Time's up screen shows when it runs out. Tested on a test copy.

**7. 🗺️ ChirpQuest for more places** *(added Oct 30, 2026)*
- Make ChirpQuest for all of Texas, not just North Texas. This could help kids all Texas-wide.
- OR make it for all states, and you can select your state, which helps kids all across the United States.

**8. ✅ New puzzles and quiz questions** *(added and built Nov 3, 2026; see 🧩 Bird Puzzle and 🎯 Bird Quiz above)*
- Done: 🥚 Life Cycle circle (one bird, real photos of every stage), ♂️♀️ Male & Female matching with lines and Submit, and 🎲 Mix it up (dropdowns, put it in order, type the name with typo fixing, habitats, true or false and more).
- Also done the same day: 🕊️ **no dead birds**: every iNaturalist photo and map pin skips sightings tagged "Dead" or described as roadkill, window strikes etc. (`looks_dead()`), after a player asked "Why does ChirpQuest have dead birds in it?"; and **bigger Pips** in 💬 Ask Pip and 📷 Photo ID.

**9. 🚨 Safety alerts for parents** *(added Nov 3, 2026)*
- When a kid sends something **threatening or inappropriate**, **shares private information** (real name, address, phone, email, school), or does something bad on the website, their parents get an **email** at home.
- That kid's account is **blocked** until a parent looks at what happened and unblocks it in 👪 Manage Accounts.
- Needs: a parent email for each account (see #10), and a careful check for what counts (ChirpQuest already removes links, emails and phone numbers from chat, so that check could also raise an alert). Be careful not to block kids by mistake for normal bird words.

**10. 📧 Emails to parents about big things** *(added Nov 3, 2026)*
- Each account can have a **parent email** (added by the parent in 👪 Manage Accounts, never shown to kids or visitors).
- Parents get emails for major things: the 🚨 safety alerts from #9, a **big 🐦 Bird Count has started**, a **new section** was added to ChirpQuest, and similar news. Not for every little thing.
- Uses the same Gmail setup as #5 (`GMAIL_ADDRESS` / `GMAIL_APP_PASSWORD` in `.env`).

**11. 🥚 More bird life cycle things** *(added Nov 6, 2026)*
- Add more about bird life cycles. The 🥚 Life Cycle circle only has 3 birds right now (also reported in the idea box), so add more to `LIFE_PHOTOS`, only with photos a person has checked really show each stage.

**12. 🎉 Major ChirpQuest Events** *(added Nov 6, 2026; the name can change later)*
- Do other events, not just the 🐦 Bird Count, all in one section. Ideas: **📸 photography challenges** and **✏️ drawing challenges**.

**13. 🎂 A ChirpQuest holiday** *(added Nov 6, 2026)*
- Make **October 24** a ChirpQuest holiday, to celebrate the big upgrade day (55, then 73, then 95 birds, the live map, Photo ID, the quiz and the puzzle).
- The day can change if another one beats it, because ChirpQuest will hopefully be under development forever! Lines of code added in `chirpquest.py` so far, going by the dates in the git history: **Oct 24: about 2,960** · Nov 3: about 2,100 · Oct 30: about 1,410 · Oct 25: about 1,040.
- ✅ *Built Nov 14:* it's in `BIRD_HOLIDAYS` as **🎂 ChirpQuest Day**, so on Oct 24 the Welcome banner says "Happy ChirpQuest Day!" with a real cockatiel photo (like Pip). Preview it any day by adding `?date=2026-10-24` to the address.

**14. 📖 More information and more sources** *(added Nov 6, 2026)*
- Add more things that help kids find information on the website, and **more sources of information** (right now: iNaturalist, Wikipedia and a few others, see "Data sources" above).

**15. 🗺️ Seasonal bird migration map** *(added Nov 6, 2026)*
- Make a **migration pattern map** that shows where birds go in each season. It would sit alongside the live bird sightings map.

**16. 📌 The side menu follows you** *(added Nov 6, 2026)*
- ✅ *Built Nov 14.* When you scroll far down a page, the side menu now **follows you** (it sticks to the top of the screen, and on short screens it can scroll by itself). Clicking a section while scrolled down opens that section at its top.
- On phones the menu is at the top and is tall (4 rows of buttons), so it stays put there instead of covering half the screen. A small "☰ Menu" button for phones could be a later idea.

**17. 🎮 Birdbound** *(added Nov 6, 2026)*
- **Birdbound (project version 1)** is a game Hana was planning to build as its own website while building ChirpQuest. Maybe bring it in as a **section in ChirpQuest**. Hana can tell us how the game works when we get to it.

**18. 🌍 More languages!** *(added Nov 14, 2026)*
- More languages! For people around the world.

**🛡️ Safety net for crashes** *(built Nov 14, 2026, before the big presentation)*
- If anything on the server ever breaks, kids now see one of Hana's friendly Pip messages ("Chirp! Something ruffled my feathers...") instead of an "Internal Server Error" page. The real problem is still written in the terminal, so it can be fixed later (`friendly_error()`).

### 💭 Maybe later
- **Pip and Gemini when Google is busy:** fixed on Nov 3 with a new key, a backup key and Hana's backup answers. If Pip still gets stuck sometimes, one idea: pause the background fact writer while a kid is chatting.
- **Season data by place:** the season charts and the "most seen this month" order use all of Texas right now. They could use North Texas only, or wherever 📍 Near me is.