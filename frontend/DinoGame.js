import React, { useRef, useEffect, useState, useCallback } from "react";
import { imageData } from "./imageData";

const DinoGame = ({ table, records }) => {
  const canvasRef = useRef(null);
  const [gameState, setGameState] = useState("ready"); // ready, playing, gameOver
  const [highScore, setHighScore] = useState(0);
  const [playerName, setPlayerName] = useState("Anonymous");
  const [showNameForm, setShowNameForm] = useState(false);
  const [pendingScore, setPendingScore] = useState(0);
  const [nameInput, setNameInput] = useState("");
  const gameDataRef = useRef({
    gameSpeed: 5,
    frameCount: 0,
    obstacles: [],
    clouds: [],
    dino: null,
    ground: null,
    animationId: null,
    images: {},
    imagesLoaded: false,
    spaceKeyHeld: false, // Track if space key is being held
    spaceKeyWasReleased: true, // Track if space was released (prevents jump spam)
    cactusCount: 0, // Count how many cacti have been spawned
    nextDoubleCactusAt: 0, // When to spawn the next double cactus (3-6)
    nextCactusFrame: 0, // Frame when next cactus should spawn
  });

  // Function to save score to Airtable
  const saveScoreToAirtable = useCallback(
    async (score, playerNameToUse) => {
      if (!table) {
        console.warn("No table available");
        return;
      }

      try {
        // Try to find fields - adjust field names based on your table structure
        // Common field names: "Score", "Points", "Date", "Player", "User"
        const fields = {};

        // Try to set score field (try common names)
        const scoreField = table.fields.find(
          (f) =>
            f.name.toLowerCase().includes("score") ||
            f.name.toLowerCase().includes("points") ||
            f.name.toLowerCase().includes("point")
        );
        if (scoreField) {
          fields[scoreField.id] = Number(score);
          console.log("Found score field:", scoreField.name, "Value:", score);
        } else {
          console.warn(
            "No score field found. Available fields:",
            table.fields.map((f) => f.name)
          );
        }

        // Try to set date field
        const dateField = table.fields.find(
          (f) =>
            f.type === "date" ||
            f.name.toLowerCase().includes("date") ||
            f.name.toLowerCase().includes("time")
        );
        if (dateField) {
          // For date fields in Airtable, use Date object
          const now = new Date();
          fields[dateField.id] = now;
          console.log(
            "Found date field:",
            dateField.name,
            "Type:",
            dateField.type
          );
        }

        // Try to set user/player field
        const userField = table.fields.find(
          (f) =>
            f.name.toLowerCase().includes("user") ||
            f.name.toLowerCase().includes("player") ||
            f.name.toLowerCase().includes("name")
        );
        if (userField) {
          // Use provided playerName or fallback to state or "Anonymous"
          fields[userField.id] = playerNameToUse || playerName || "Anonymous";
          console.log(
            "Found user field:",
            userField.name,
            "Value:",
            fields[userField.id]
          );
        }

        // Create record if we have at least one field
        if (Object.keys(fields).length > 0) {
          // Check permissions with the specific fields we're trying to create
          const hasPermission = table.hasPermissionToCreateRecords([
            { fields },
          ]);
          if (!hasPermission) {
            console.error(
              "❌ No permission to create records with these fields in this table.\n" +
                "To fix this:\n" +
                "1. Go to your Airtable Interface settings\n" +
                "2. Select this extension (Dino Game)\n" +
                "3. Make sure it's linked to the correct table\n" +
                "4. Enable write permissions for the extension\n" +
                "5. Check that your user has 'Editor' or 'Creator' permissions on the table"
            );
            alert(
              "Permission requise : L'extension n'a pas la permission de créer des enregistrements.\n\n" +
                "Pour corriger :\n" +
                "1. Allez dans les paramètres de votre Interface Airtable\n" +
                "2. Sélectionnez cette extension\n" +
                "3. Vérifiez qu'elle est liée à la bonne table\n" +
                "4. Activez les permissions d'écriture"
            );
            return;
          }

          console.log("Creating record with fields:", fields);
          console.log(
            "Field types:",
            Object.keys(fields).map((fieldId) => {
              const field = table.fields.find((f) => f.id === fieldId);
              return field ? `${field.name} (${field.type})` : "unknown";
            })
          );

          try {
            const recordId = await table.createRecordAsync(fields);
            console.log(
              "✅ Score saved to Airtable! Record ID:",
              recordId,
              "Score:",
              score
            );
          } catch (createError) {
            console.error("❌ Error creating record:", createError);
            console.error("Fields attempted:", fields);
            // Try to provide more helpful error message
            if (createError.message) {
              console.error("Error message:", createError.message);
            }
            throw createError; // Re-throw to be caught by outer catch
          }
        } else {
          console.warn(
            'No suitable fields found in table. Please add fields named "Score" or "Points", "Date", and optionally "User" or "Player".',
            "Available fields:",
            table.fields.map((f) => `${f.name} (${f.type})`)
          );
        }
      } catch (error) {
        console.error("❌ Error saving score to Airtable:", error);
        console.error("Error details:", error.message);
        if (error.stack) {
          console.error("Stack trace:", error.stack);
        }
        // Show user-friendly error message
        alert(
          "Erreur lors de l'enregistrement du score :\n" +
            (error.message || "Erreur inconnue") +
            "\n\nVérifiez la console pour plus de détails."
        );
      }
    },
    [table, playerName]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const CANVAS_WIDTH = 800;
    const CANVAS_HEIGHT = 400; // Increased height for better visibility
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;

    // Game variables
    const gravity = 0.6;
    let scoreCounter = 0;

    const gameData = gameDataRef.current;
    gameData.gameSpeed = 5;
    gameData.frameCount = 0;
    // Initialize random timing for first cactus
    gameData.nextCactusFrame = Math.floor(Math.random() * 60) + 80; // Random between 80-140 frames

    const groundY = CANVAS_HEIGHT - 50; // Y position where ground starts (top of ground)
    const dinoWidth = 80; // Increased   size
    const dinoHeight = 86; // Increased size (2x original)
    const cactusWidth = 40; // Increased size
    const cactusHeight = 60; // Increased size (2x original)
    const dinoYOffset = 15; // Vertical offset for dino position
    const bigCactusWidth = 60; // Bigger cactus width (1.5x)
    const bigCactusHeight = 90; // Bigger cactus height (1.5x)

    const dino = {
      x: 50,
      y: groundY - dinoHeight + dinoYOffset, // Dinosaure position: bottom edge at groundY
      width: dinoWidth,
      height: dinoHeight,
      velocityY: 0,
      jumping: false,
      color: "#535353",
    };
    gameData.dino = dino;

    const ground = {
      x: 0,
      y: groundY,
      width: CANVAS_WIDTH,
      height: 50,
    };
    gameData.ground = ground;

    gameData.obstacles = [];
    gameData.clouds = [];

    // Load images
    const imageNames = [
      "dino-stationary",
      "dino-run-0",
      "dino-run-1",
      "dino-lose",
      "cactus",
      "clouds",
      "ground",
      "gameover",
    ];

    let imagesLoadedCount = 0;
    const totalImages = imageNames.length;

    const checkAllImagesLoaded = () => {
      imagesLoadedCount++;
      if (imagesLoadedCount >= totalImages) {
        gameData.imagesLoaded = true;
      }
    };

    // Load images from base64 data URLs (Airtable doesn't serve PNG files)
    // This avoids HTTP requests and works reliably
    imageNames.forEach((name) => {
      const img = new Image();

      img.onload = () => {
        checkAllImagesLoaded();
      };

      img.onerror = () => {
        console.warn(`Failed to load image: ${name}.png`);
        checkAllImagesLoaded(); // Continue even if image fails
      };

      // Use base64 data URL from imageData
      const dataUrl = imageData[name];
      if (dataUrl) {
        img.src = dataUrl;
      } else {
        console.warn(`No data URL found for: ${name}.png`);
        checkAllImagesLoaded();
      }

      gameData.images[name] = img;
    });

    // Initialize clouds
    const cloudWidth = 1600; // Much wider to avoid being squashed
    const cloudHeight = 80; // Less tall to maintain natural proportions
    for (let i = 0; i < 3; i++) {
      gameData.clouds.push({
        x: Math.random() * CANVAS_WIDTH + i * 1200,
        y: Math.random() * 100 + 20,
        width: cloudWidth,
        height: cloudHeight,
      });
    }

    // Helper function to check if image is valid
    function isValidImage(img) {
      return (
        img &&
        img.complete &&
        !img.error &&
        img.naturalWidth > 0 &&
        img.naturalHeight > 0
      );
    }

    // Draw functions
    function drawDino() {
      let dinoImage;
      if (gameData.imagesLoaded) {
        if (gameState === "gameOver") {
          dinoImage = gameData.images["dino-lose"];
        } else if (dino.jumping) {
          dinoImage = gameData.images["dino-stationary"];
        } else {
          // Animate running
          const runFrame = Math.floor(gameData.frameCount / 5) % 2;
          dinoImage = gameData.images[`dino-run-${runFrame}`];
        }

        if (isValidImage(dinoImage)) {
          try {
            // Draw dinosaure - use dino.y which is already calculated correctly
            // Increased size for better visibility
            ctx.drawImage(dinoImage, dino.x, dino.y, dinoWidth, dinoHeight);
            return;
          } catch (e) {
            console.warn("Error drawing dino image:", e);
          }
        }
      }

      // Fallback: draw simple rectangle if images not loaded
      ctx.fillStyle = dino.color;
      ctx.fillRect(dino.x, dino.y, dino.width, dino.height);
      ctx.fillStyle = "#fff";
      ctx.fillRect(dino.x + 25, dino.y + 10, 8, 8);
    }

    function drawGround() {
      if (!gameData.imagesLoaded) {
        ctx.fillStyle = "#535353";
        ctx.fillRect(ground.x, ground.y, ground.width, ground.height);
        return;
      }

      const groundImage = gameData.images["ground"];
      if (isValidImage(groundImage)) {
        try {
          // Draw repeating ground pattern
          const patternWidth = groundImage.naturalWidth || 2400;
          const patternHeight = groundImage.naturalHeight || 24;
          // Calculate offset for seamless scrolling
          // Use modulo to wrap around, ensuring continuous scrolling without jumps
          const offset = ground.x % patternWidth;

          // Draw ground tiles to fill the screen
          // Start from negative offset to cover the left edge, then repeat pattern
          for (let x = -offset; x < CANVAS_WIDTH; x += patternWidth) {
            ctx.drawImage(
              groundImage,
              x,
              ground.y,
              patternWidth,
              patternHeight
            );
          }
          return;
        } catch (e) {
          console.warn("Error drawing ground image:", e);
        }
      }

      // Fallback
      ctx.fillStyle = "#535353";
      ctx.fillRect(ground.x, ground.y, ground.width, ground.height);
    }

    function drawObstacle(obstacle) {
      if (gameData.imagesLoaded) {
        const cactusImage = gameData.images["cactus"];
        if (isValidImage(cactusImage)) {
          try {
            // Draw cactus using obstacle's own width and height
            // This allows big cacti to be drawn at their actual size
            ctx.drawImage(
              cactusImage,
              obstacle.x,
              obstacle.y,
              obstacle.width,
              obstacle.height
            );
            return;
          } catch (e) {
            console.warn("Error drawing cactus image:", e);
          }
        }
      }

      // Fallback: draw simple rectangle
      ctx.fillStyle = "#535353";
      ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
    }

    function drawCloud(cloud) {
      if (gameData.imagesLoaded) {
        const cloudsImage = gameData.images["clouds"];
        if (isValidImage(cloudsImage)) {
          try {
            // Draw cloud sprite (assuming it's a sprite sheet or single cloud)
            ctx.drawImage(
              cloudsImage,
              cloud.x,
              cloud.y,
              cloud.width,
              cloud.height
            );
            return;
          } catch (e) {
            console.warn("Error drawing cloud image:", e);
          }
        }
      }

      // Fallback: draw simple cloud shape
      ctx.fillStyle = "#535353";
      ctx.beginPath();
      ctx.arc(cloud.x, cloud.y, cloud.width / 2, 0, Math.PI * 2);
      ctx.arc(cloud.x + 15, cloud.y, cloud.width / 2, 0, Math.PI * 2);
      ctx.arc(cloud.x + 30, cloud.y, cloud.width / 2, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawScore() {
      ctx.fillStyle = "#535353";
      ctx.font = "20px Arial";
      ctx.fillText(`Score: ${scoreCounter}`, CANVAS_WIDTH - 150, 30);
      if (highScore > 0) {
        ctx.fillText(`HI: ${highScore}`, CANVAS_WIDTH - 150, 55);
      }
    }

    function drawGameOver() {
      ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      if (gameData.imagesLoaded) {
        const gameoverImage = gameData.images["gameover"];
        if (isValidImage(gameoverImage)) {
          try {
            const imgWidth = gameoverImage.naturalWidth || 192;
            const imgHeight = gameoverImage.naturalHeight || 42;
            ctx.drawImage(
              gameoverImage,
              CANVAS_WIDTH / 2 - imgWidth / 2,
              CANVAS_HEIGHT / 2 - imgHeight / 2 - 20,
              imgWidth,
              imgHeight
            );
          } catch (e) {
            console.warn("Error drawing gameover image:", e);
          }
        }
      }

      ctx.fillStyle = "#fff";
      ctx.font = "20px Arial";
      ctx.textAlign = "center";
      ctx.fillText(
        "Press SPACE to restart",
        CANVAS_WIDTH / 2,
        CANVAS_HEIGHT / 2 + 30
      );
      ctx.textAlign = "left";
    }

    function drawReady() {
      ctx.fillStyle = "#535353";
      ctx.font = "20px Arial";
      ctx.textAlign = "center";
      ctx.fillText("Press SPACE to start", CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
      ctx.textAlign = "left";
    }

    // Update functions
    function updateDino() {
      if (dino.jumping) {
        // Variable jump: if space is released, apply stronger gravity
        // If space is held, apply normal gravity (allows higher jump)
        const currentGravity = gameData.spaceKeyHeld ? gravity : gravity * 2.5;
        dino.velocityY += currentGravity;
        dino.y += dino.velocityY;

        // Stop at ground level (feet touch groundY with offset)
        const groundLevel = groundY - dinoHeight + dinoYOffset;
        if (dino.y >= groundLevel) {
          dino.y = groundLevel;
          dino.velocityY = 0;
          dino.jumping = false;
          // Reset space key state when landing to allow new jump
          // Only reset if space is not currently held (to prevent immediate jump)
          if (!gameData.spaceKeyHeld) {
            gameData.spaceKeyWasReleased = true;
          }
        }
      }
    }

    function updateObstacles() {
      // Add new obstacles with random timing
      if (gameData.frameCount >= gameData.nextCactusFrame) {
        // Add first cactus
        gameData.obstacles.push({
          x: CANVAS_WIDTH,
          y: groundY - cactusHeight + 10, // Cactus bottom edge at groundY
          width: cactusWidth,
          height: cactusHeight,
        });

        gameData.cactusCount++;

        // Every 3 to 6 cacti, add a second bigger cactus right next to it
        // Choose a random number between 3-6 for when to add the double cactus
        if (gameData.nextDoubleCactusAt === 0) {
          // Randomly choose when to add double cactus (between 3-6)
          gameData.nextDoubleCactusAt = Math.floor(Math.random() * 4) + 3; // 3, 4, 5, or 6
        }

        // Add double cactus when we reach the chosen count
        if (gameData.cactusCount === gameData.nextDoubleCactusAt) {
          // Add second bigger cactus, collé au premier
          // Both cacti should have their base at the same Y position (groundY + 10)
          // So: y + height = groundY + 10, therefore y = groundY + 10 - height
          const cactusBaseY = groundY + 10; // Base Y position (same for both cacti)
          gameData.obstacles.push({
            x: CANVAS_WIDTH + cactusWidth - 5, // Collé au premier cactus
            y: cactusBaseY - bigCactusHeight, // Bigger cactus, base aligned with first cactus
            width: bigCactusWidth,
            height: bigCactusHeight,
            isDoubleCactus: true, // Mark as double cactus for bonus points
          });
          // Reset for next cycle
          gameData.nextDoubleCactusAt = 0;
        }

        // Reset counter after 6 to allow pattern to repeat
        if (gameData.cactusCount >= 6) {
          gameData.cactusCount = 0;
        }

        // Schedule next cactus with random timing
        // Adjust base interval based on game speed - faster game = more frequent cacti
        // Base interval decreases as speed increases (minimum 60 frames)
        const baseInterval = Math.max(60, 120 - (gameData.gameSpeed - 5) * 5);
        const randomVariation = Math.floor(Math.random() * 80) - 40; // -40 to +40
        gameData.nextCactusFrame =
          gameData.frameCount + baseInterval + randomVariation;
      }

      // Update obstacles
      gameData.obstacles.forEach((obstacle, index) => {
        obstacle.x -= gameData.gameSpeed;

        // Remove off-screen obstacles
        if (obstacle.x + obstacle.width < 0) {
          gameData.obstacles.splice(index, 1);
          // Give bonus points for double cactus (20 points instead of 10)
          if (obstacle.isDoubleCactus) {
            scoreCounter += 20;
          } else {
            scoreCounter += 10;
          }
          // setScore(scoreCounter);
        }

        // Collision detection
        if (
          dino.x < obstacle.x + obstacle.width &&
          dino.x + dino.width > obstacle.x &&
          dino.y < obstacle.y + obstacle.height &&
          dino.y + dino.height > obstacle.y
        ) {
          if (scoreCounter > highScore) {
            setHighScore(scoreCounter);
          }

          // Stop game first
          setGameState("gameOver");
          if (gameData.animationId) {
            cancelAnimationFrame(gameData.animationId);
            gameData.animationId = null;
          }

          // Show name form instead of prompt
          if (table && scoreCounter > 0) {
            setPendingScore(scoreCounter);
            setShowNameForm(true);
            setNameInput("");
          }
        }
      });
    }

    function updateClouds() {
      gameData.clouds.forEach((cloud) => {
        cloud.x -= gameData.gameSpeed * 0.5;
        if (cloud.x + cloud.width < 0) {
          cloud.x = CANVAS_WIDTH;
          cloud.y = Math.random() * 50 + 20;
        }
      });
    }

    function updateGround() {
      ground.x += gameData.gameSpeed; // Move right
      // Don't reset ground.x - use modulo in drawGround for seamless scrolling
      // This prevents visual jumps
    }

    // Game loop
    function gameLoop() {
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      if (gameState === "ready") {
        drawGround();
        drawDino();
        gameData.clouds.forEach(drawCloud);
        drawReady();
        return;
      }

      if (gameState === "gameOver") {
        drawGround();
        drawDino();
        gameData.obstacles.forEach(drawObstacle);
        gameData.clouds.forEach(drawCloud);
        drawScore();
        drawGameOver();
        return;
      }

      // Playing state
      updateDino();
      updateObstacles();
      updateClouds();
      updateGround();

      // Increase game speed progressively based on score
      // Speed increases every 50 points, with a maximum speed cap
      const speedIncreaseInterval = 50; // Reduced from 100 for faster acceleration
      const speedIncrement = 0.5; // Increased from 0.3 for faster acceleration
      const maxSpeed = 18; // Increased maximum speed cap

      const newSpeed =
        5 + Math.floor(scoreCounter / speedIncreaseInterval) * speedIncrement;
      if (newSpeed <= maxSpeed) {
        gameData.gameSpeed = newSpeed;
      } else {
        gameData.gameSpeed = maxSpeed;
      }

      // Draw everything
      drawGround();
      drawDino();
      gameData.obstacles.forEach(drawObstacle);
      gameData.clouds.forEach(drawCloud);
      drawScore();

      gameData.frameCount++;
      gameData.animationId = requestAnimationFrame(gameLoop);
    }

    // Start game loop
    if (gameState === "ready" || gameState === "playing") {
      gameData.animationId = requestAnimationFrame(gameLoop);
    } else {
      gameLoop();
    }

    // Keyboard handlers
    function handleKeyDown(e) {
      if (e.code === "Space" || e.key === " ") {
        e.preventDefault();

        if (gameState === "ready") {
          setGameState("playing");
          gameData.gameSpeed = 5;
          gameData.frameCount = 0;
          gameData.nextCactusFrame = Math.floor(Math.random() * 60) + 80; // Reset random timing
          scoreCounter = 0;
          // setScore(0);
          gameData.obstacles = [];
          gameData.cactusCount = 0; // Reset cactus counter
          gameData.nextDoubleCactusAt = 0; // Reset double cactus timing
          dino.y = groundY - dinoHeight + dinoYOffset;
          dino.velocityY = 0;
          dino.jumping = false;
        } else if (gameState === "gameOver") {
          setGameState("ready");
          gameData.gameSpeed = 5;
          gameData.frameCount = 0;
          gameData.nextCactusFrame = Math.floor(Math.random() * 60) + 80; // Reset random timing
          scoreCounter = 0;
          // setScore(0);
          gameData.obstacles = [];
          gameData.cactusCount = 0; // Reset cactus counter
          gameData.nextDoubleCactusAt = 0; // Reset double cactus timing
          dino.y = groundY - dinoHeight + dinoYOffset;
          dino.velocityY = 0;
          dino.jumping = false;
        } else if (
          gameState === "playing" &&
          !dino.jumping &&
          gameData.spaceKeyWasReleased
        ) {
          // Start jump only if space was previously released (prevents jump spam)
          dino.jumping = true;
          dino.velocityY = -15; // Initial jump velocity
          gameData.spaceKeyHeld = true; // Mark that space is being held
          gameData.spaceKeyWasReleased = false; // Prevent jumping again until key is released
        } else if (gameState === "playing" && dino.jumping) {
          // If already jumping, mark that space is still held
          gameData.spaceKeyHeld = true;
        }
      }
    }

    function handleKeyUp(e) {
      if (e.code === "Space" || e.key === " ") {
        e.preventDefault();
        // Release space key - this will make the jump shorter
        gameData.spaceKeyHeld = false;
        // Mark that space was released, allowing a new jump
        gameData.spaceKeyWasReleased = true;
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      if (gameData.animationId) {
        cancelAnimationFrame(gameData.animationId);
        gameData.animationId = null;
      }
    };
  }, [gameState, highScore, saveScoreToAirtable, table]);

  // Process scores from records
  const getTopScores = useCallback(() => {
    if (!records || !table) {
      return { last7Days: [], allTime: [] };
    }

    // Find score and date fields
    const scoreField = table.fields.find(
      (f) =>
        f.name.toLowerCase().includes("score") ||
        f.name.toLowerCase().includes("points") ||
        f.name.toLowerCase().includes("point")
    );
    const dateField = table.fields.find(
      (f) =>
        f.type === "date" ||
        f.name.toLowerCase().includes("date") ||
        f.name.toLowerCase().includes("time")
    );
    const userField = table.fields.find(
      (f) =>
        f.name.toLowerCase().includes("user") ||
        f.name.toLowerCase().includes("player") ||
        f.name.toLowerCase().includes("name")
    );

    if (!scoreField) {
      return { last7Days: [], allTime: [] };
    }

    // Process all records
    const scores = records
      .map((record) => {
        const score = record.getCellValue(scoreField.id);
        const date = dateField ? record.getCellValue(dateField.id) : null;
        const user = userField ? record.getCellValue(userField.id) : null;

        if (score === null || score === undefined) return null;

        return {
          score: typeof score === "number" ? score : parseInt(score) || 0,
          date: date ? new Date(date) : new Date(),
          user: user || "Anonymous",
        };
      })
      .filter((s) => s !== null && s.score > 0);

    // Calculate date 7 days ago
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    // Filter last 7 days
    const last7DaysScores = scores
      .filter((s) => s.date >= sevenDaysAgo)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10); // Top 10

    // All time scores
    const allTimeScores = scores.sort((a, b) => b.score - a.score).slice(0, 10); // Top 10

    return {
      last7Days: last7DaysScores,
      allTime: allTimeScores,
    };
  }, [records, table]);

  const topScores = getTopScores();

  // Handle name form submission
  const handleNameSubmit = (e) => {
    e.preventDefault();
    const finalName = nameInput.trim() || "Anonymous";
    setPlayerName(finalName);
    setShowNameForm(false);

    // Save score to Airtable with the player name
    if (table && pendingScore > 0) {
      saveScoreToAirtable(pendingScore, finalName).catch((error) => {
        console.error("Failed to save score:", error);
      });
    }
    setPendingScore(0);
    setNameInput("");
  };

  return (
    <div className="flex flex-col items-center justify-center w-full h-full py-4">
      <canvas ref={canvasRef} style={{ maxWidth: "100%", height: "auto" }} />

      {/* Name Input Form */}
      {showNameForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-gray700 rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
            <h2 className="text-2xl font-bold mb-4 text-gray-gray700 dark:text-gray-gray200">
              Enregistrer votre score
            </h2>
            <p className="text-sm text-gray-gray600 dark:text-gray-gray400 mb-4">
              Votre score : <span className="font-bold">{pendingScore}</span>
            </p>
            <form onSubmit={handleNameSubmit}>
              <label
                htmlFor="playerName"
                className="block text-sm font-medium text-gray-gray700 dark:text-gray-gray200 mb-2"
              >
                Entrez votre nom :
              </label>
              <input
                id="playerName"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Votre nom (optionnel)"
                className="w-full px-4 py-2 border border-gray-gray300 dark:border-gray-gray600 rounded-lg bg-white dark:bg-gray-gray600 text-gray-gray700 dark:text-gray-gray200 focus:outline-none focus:ring-2 focus:ring-blue-500 mb-4"
                autoFocus
              />
              <div className="flex gap-3">
                <button
                  type="submit"
                  className="flex-1 bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-4 rounded-lg transition-colors"
                >
                  Enregistrer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNameForm(false);
                    const finalName = "Anonymous";
                    setPlayerName(finalName);
                    if (table && pendingScore > 0) {
                      saveScoreToAirtable(pendingScore, finalName).catch(
                        (error) => {
                          console.error("Failed to save score:", error);
                        }
                      );
                    }
                    setPendingScore(0);
                    setNameInput("");
                  }}
                  className="flex-1 bg-gray-gray200 hover:bg-gray-gray300 dark:bg-gray-gray600 dark:hover:bg-gray-gray500 text-gray-gray700 dark:text-gray-gray200 font-medium py-2 px-4 rounded-lg transition-colors"
                >
                  Passer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Score Tables */}
      <div className="w-full max-w-4xl mt-6 px-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Last 7 Days Scores */}
        <div className="bg-white dark:bg-gray-gray700 rounded-lg shadow p-4">
          <h2 className="text-xl font-bold mb-3 text-gray-gray700 dark:text-gray-gray200">
            🏆 Top 7 derniers jours
          </h2>
          {topScores.last7Days.length > 0 ? (
            <div className="space-y-2">
              {topScores.last7Days.map((item, index) => (
                <div
                  key={index}
                  className="flex justify-between items-center p-2 bg-gray-gray50 dark:bg-gray-gray600 rounded"
                >
                  <span className="text-sm font-medium text-gray-gray600 dark:text-gray-gray300">
                    #{index + 1} {item.user}
                  </span>
                  <span className="text-sm font-bold text-gray-gray700 dark:text-gray-gray200">
                    {item.score}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-gray500 dark:text-gray-gray400">
              Aucun score enregistré cette semaine
            </p>
          )}
        </div>

        {/* All Time Scores */}
        <div className="bg-white dark:bg-gray-gray700 rounded-lg shadow p-4">
          <h2 className="text-xl font-bold mb-3 text-gray-gray700 dark:text-gray-gray200">
            🌟 Meilleurs scores
          </h2>
          {topScores.allTime.length > 0 ? (
            <div className="space-y-2">
              {topScores.allTime.map((item, index) => (
                <div
                  key={index}
                  className="flex justify-between items-center p-2 bg-gray-gray50 dark:bg-gray-gray600 rounded"
                >
                  <span className="text-sm font-medium text-gray-gray600 dark:text-gray-gray300">
                    #{index + 1} {item.user}
                  </span>
                  <span className="text-sm font-bold text-gray-gray700 dark:text-gray-gray200">
                    {item.score}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-gray500 dark:text-gray-gray400">
              Aucun score enregistré
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default DinoGame;
