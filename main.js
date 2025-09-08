// Main game loop and initialization
let game;
let aiController;

function init() {
    const canvas = document.getElementById('gameCanvas');
    game = new Game(canvas);
    aiController = new AIController(game);
    
    // Auto-start AI training since user only wants to watch AI
    setTimeout(() => {
        aiController.startTraining();
        console.log("AI training started automatically");
    }, 1000);
    
    // Start game loop
    gameLoop();
}

function gameLoop() {
    game.update();
    aiController.update();
    game.render();
    
    requestAnimationFrame(gameLoop);
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', init);