# 🏏 CricScore

A modern offline-first cricket scoring application built with React Native and Expo.

CricScore allows users to score cricket matches ball-by-ball, generate professional scorecards, export PDF reports, and resume matches anytime.

---

## ✨ Features

### Match Management

- Create unlimited cricket matches
- Custom match name
- Team names
- Custom overs (1–100)
- Custom wickets (1–20)
- Toss screen with virtual coin flip
- Resume unfinished matches
- Match history
- Delete matches

---

### Live Scoring

- Ball-by-ball scoring
- Runs (0–6)
- Wide
- No Ball
- Bye
- Leg Bye
- Wicket
- Wide + Wicket
- No Ball + Wicket
- Undo
- Swap Strike
- Retire Batter

Automatic:

- Strike rotation
- Bowler change
- End innings detection
- Target calculation
- Required Run Rate
- Current Run Rate
- Remaining wickets
- Remaining overs

---

### Statistics

Live Batting Statistics

- Runs
- Balls
- 4s
- 6s
- Strike Rate

Live Bowling Statistics

- Overs
- Maidens
- Runs
- Wickets
- Economy

---

### Timeline

- Ball-by-ball timeline
- Extras support
- Wickets
- Auto scrolling

---

### Scorecard

- Batting
- Bowling
- Extras
- Fall of Wickets
- Overs
- Analytics
- Partnership
- Manhattan Graph
- Worm Graph

---

### Match Summary

- Winner
- Player of Match
- Top Batter
- Top Bowler
- Highest Partnership

---

### PDF Export

Professional multi-page PDF reports

Includes

- Cover Page
- Match Summary
- First Innings
- Second Innings
- Batting Scorecards
- Bowling Scorecards
- Extras
- Fall of Wickets
- Partnerships
- Analytics

---

## 📱 Screens

- Home
- Create Match
- Toss
- Live Scoring
- Scorecard
- Analytics
- Match Summary
- Match History
- PDF Preview
- Settings
- About
- Help

---

## 🛠 Tech Stack

- React Native
- Expo SDK 56
- Expo Router
- TypeScript
- AsyncStorage
- expo-print
- expo-sharing
- react-native-svg
- react-native-gifted-charts

---

## Installation

Clone the repository

```bash
git clone <repository-url>
```

Install dependencies

```bash
npm install
```

Run

```bash
npx expo start
```

Android

```bash
npx expo run:android
```

---

## Build

Android APK

```bash
eas build --platform android --profile preview
```

Play Store AAB

```bash
eas build --platform android --profile production
```

---

## Project Structure

```
app/
components/
assets/
utils/
hooks/
types/
```

---

## Current Version

**v1.0.0**

### Included

- Offline scoring
- Professional scorecards
- PDF export
- Analytics
- Match history
- Modern UI
- Dark mode

---

## Planned for v2

- SQLite database
- Backup & Restore
- Player Career Statistics
- Team Logos
- Player Photos
- Cloud Sync
- Banner Ads
- Multi-language
- iOS Release

---

## License

MIT License

---

Developed with ❤️ using React Native & Expo.
