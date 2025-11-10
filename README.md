# 🦕 Airdino - Dino Game for Airtable

A fun and interactive Dino Game (Chrome T-Rex clone) built as an Airtable Interface Extension. Play the game, compete for high scores, and track your progress in Airtable!

## 🎮 Features

- **Classic Dino Game**: Side-scrolling runner game with jumping mechanics
- **Score Tracking**: Automatically saves scores to your Airtable table
- **Leaderboards**: View top scores from the last 7 days and all-time
- **Player Names**: Customize your player name (defaults to "Anonymous")
- **Progressive Difficulty**: Game speed increases as you score higher
- **Variable Jump**: Hold spacebar longer for higher jumps
- **Bonus Obstacles**: Double cacti appear randomly for extra points

## 🚀 Getting Started

### Prerequisites

- An Airtable account
- Node.js installed
- Airtable Blocks CLI

### Installation

1. Clone or download this repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Link the extension to your Airtable base:
   ```bash
   npx @airtable/blocks-cli init
   ```

4. Start development server:
   ```bash
   npx @airtable/blocks-cli dev
   ```

### Setting Up Your Airtable Table

Create a table with the following fields (names are flexible, the extension will auto-detect):

- **Score** (Number): Field name should contain "score", "points", or "point"
- **Date** (Date): Field name should contain "date" or "time", or be a date type field
- **Player** (Single line text): Field name should contain "user", "player", or "name"

Example field names that work:
- `Score`, `Date`, `Player`
- `Points`, `Time`, `User`
- `Point`, `Date`, `Name`

### Permissions

Make sure to:
1. Link the extension to your table in Airtable Interface settings
2. Enable write permissions for the extension
3. Ensure you have 'Editor' or 'Creator' permissions on the table

## 🎯 How to Play

1. **Start**: Click anywhere on the game canvas or press spacebar
2. **Jump**: Press and hold spacebar to jump over obstacles
   - Short press = short jump
   - Long press = long jump
3. **Avoid**: Jump over cacti to avoid collision
4. **Score**: Earn 10 points per regular cactus, 20 points for double cacti
5. **Difficulty**: Game speed increases as your score increases

## 🏗️ Project Structure

```
airdino/
├── block.json              # Airtable extension configuration
├── package.json            # Dependencies
├── tailwind.config.js      # Tailwind CSS config
├── frontend/
│   ├── index.js           # Main entry point
│   ├── DinoGame.js        # Game logic and Airtable integration
│   ├── imageData.js       # Base64 encoded game sprites
│   ├── style.css          # Styles
│   └── images/            # Original sprite files
└── README.md              # This file
```

## 🛠️ Development

### Available Scripts

- `npm run lint`: Run ESLint to check code quality

### Building

Airtable automatically builds the extension during development and deployment. No manual build step required.

### Code Style

- Functional React components
- Hooks-based state management
- Tailwind CSS for styling
- Canvas API for game rendering

## 📋 Requirements

- Node.js 14+ recommended
- Modern browser with Canvas support
- Airtable account with Interface access

## 🐛 Troubleshooting

### Scores Not Saving

**Error**: "No permission to create records"

**Solution**:
1. Check Airtable Interface settings
2. Verify extension is linked to correct table
3. Enable write permissions
4. Ensure you have Editor/Creator permissions

### Images Not Displaying

Images are embedded as base64 data URLs. If images don't appear:
- Check browser console for errors
- Game will use fallback shapes if images fail to load

### Game Not Responding

- Check browser console for JavaScript errors
- Ensure canvas is properly initialized
- Try refreshing the page

## 📝 License

MIT License - See LICENSE.md for details

## 🙏 Credits

- Game sprites from [Dino-Game-Clone](https://github.com/AbinandhMJ/Dino-Game-Clone)
- Built with React and Airtable Blocks SDK
- Styled with Tailwind CSS

## 📧 Support

For issues or questions, please check the Airtable Blocks documentation or open an issue in the repository.

---

**Note**: This extension requires the `import React from "react"` statement even if React is not directly used. This is a requirement of Airtable's extension system.

