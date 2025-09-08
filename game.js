class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.width = canvas.width;
        this.height = canvas.height;
        
        this.gameState = 'waiting'; // 'waiting', 'playing', 'gameOver'
        this.score = 0;
        this.bestScore = parseInt(localStorage.getItem('bestScore')) || 0;
        
        this.gravity = 0.6;
        this.jumpStrength = -12;
        
        this.pipes = [];
        this.pipeWidth = 80;
        this.pipeGap = 200;
        this.pipeSpeed = 3; // Faster game speed for quicker training
        this.pipeSpawnTimer = 0;
        this.pipeSpawnInterval = 60; // Faster pipe spawning for more learning opportunities
        
        this.groundHeight = 100;
        this.groundY = this.height - this.groundHeight;
        
        this.birds = [];
        this.isAIMode = false;
        
        this.setupEventListeners();
    }
    
    setupEventListeners() {
        document.addEventListener('keydown', (e) => {
            if (e.code === 'Space' && !this.isAIMode) {
                e.preventDefault();
                this.handleJump();
            }
        });
        
        this.canvas.addEventListener('click', () => {
            if (!this.isAIMode) {
                this.handleJump();
            }
        });
    }
    
    handleJump() {
        if (this.gameState === 'waiting') {
            this.startGame();
        } else if (this.gameState === 'playing' && this.birds.length > 0) {
            this.birds[0].jump();
        } else if (this.gameState === 'gameOver') {
            this.resetGame();
        }
    }
    
    startGame() {
        this.gameState = 'playing';
        this.score = 0;
        this.pipes = [];
        this.pipeSpawnTimer = 0;
        
        // Only create manual bird if not in AI mode
        if (!this.isAIMode) {
            this.birds = [new Bird(100, this.height / 2)];
        }
        // AI birds are managed by AIController, don't override them
    }
    
    resetGame() {
        this.gameState = 'waiting';
        this.score = 0;
        this.pipes = [];
        this.pipeSpawnTimer = 0;
        this.birds = [];
    }
    
    update() {
        if (this.gameState !== 'playing') {
            // Debug: log when game is not in playing state
            if (this.isAIMode && this.gameState === 'waiting') {
                console.log("Game state is 'waiting' but AI mode is active - this might be wrong");
            }
            return;
        }
        
        this.updatePipes();
        this.updateBirds();
        this.checkCollisions();
        this.updateScore();
        
        if (!this.isAIMode && this.birds.length === 0) {
            this.gameState = 'gameOver';
        }
    }
    
    updatePipes() {
        this.pipeSpawnTimer++;
        if (this.pipeSpawnTimer >= this.pipeSpawnInterval) {
            this.spawnPipe();
            console.log(`Spawned pipe #${this.pipes.length} at timer=${this.pipeSpawnTimer}`);
            this.pipeSpawnTimer = 0;
        }
        
        for (let i = this.pipes.length - 1; i >= 0; i--) {
            this.pipes[i].update();
            if (this.pipes[i].x + this.pipeWidth < 0) {
                this.pipes.splice(i, 1);
            }
        }
    }
    
    updateBirds() {
        for (let i = this.birds.length - 1; i >= 0; i--) {
            const bird = this.birds[i];
            const oldX = bird.x;
            const oldY = bird.y;
            bird.update();
            
            // Debug: log movement of first bird occasionally
            if (i === 0 && this.pipeSpawnTimer % 120 === 0) {
                console.log(`Bird 0 moved: x=${oldX.toFixed(1)} → ${bird.x.toFixed(1)}, y=${oldY.toFixed(1)} → ${bird.y.toFixed(1)}, alive=${bird.alive}`);
            }
        }
    }
    
    checkCollisions() {
        for (let i = this.birds.length - 1; i >= 0; i--) {
            const bird = this.birds[i];
            let collision = false;
            
            // Ground and ceiling collision
            if (bird.y + bird.radius > this.groundY || bird.y - bird.radius < 0) {
                collision = true;
            }
            
            // Pipe collision
            for (const pipe of this.pipes) {
                if (bird.x + bird.radius > pipe.x && 
                    bird.x - bird.radius < pipe.x + this.pipeWidth) {
                    if (bird.y - bird.radius < pipe.topHeight || 
                        bird.y + bird.radius > pipe.bottomY) {
                        collision = true;
                        break;
                    }
                }
            }
            
            if (collision) {
                if (this.isAIMode) {
                    bird.alive = false;
                    bird.fitness = this.calculateFitness(bird);
                } else {
                    this.birds.splice(i, 1);
                }
            }
        }
        
        // Don't remove dead birds in AI mode - let AIController handle them
        if (!this.isAIMode) {
            // Only filter birds in manual mode
            this.birds = this.birds.filter(bird => bird.alive);
        }
    }
    
    calculateFitness(bird) {
        let fitness = 0;
        
        // Base reward for distance traveled (most important for early learning)
        fitness += bird.x * 1.0;
        
        // Huge reward for passing pipes (exponential to encourage pipe clearing)
        fitness += this.score * this.score * 500;
        
        // Bonus for staying alive longer
        fitness += bird.alive ? 100 : 0;
        
        // Small penalty for hitting ground vs pipes (encourage proper flying)
        if (!bird.alive) {
            if (bird.y > this.groundY || bird.y < 0) {
                fitness -= 100; // Ground/ceiling penalty
            } else {
                fitness -= 50; // Pipe penalty (less harsh)
            }
        }
        
        return Math.max(1, fitness); // Minimum fitness of 1
    }
    
    updateScore() {
        for (const pipe of this.pipes) {
            if (!pipe.passed) {
                // Check if any bird has passed this pipe
                let pipePassed = false;
                for (const bird of this.birds) {
                    if (bird.alive && pipe.x + this.pipeWidth < bird.x) {
                        pipePassed = true;
                        break;
                    }
                }
                
                if (pipePassed) {
                    pipe.passed = true;
                    this.score++;
                    if (this.score > this.bestScore) {
                        this.bestScore = this.score;
                        localStorage.setItem('bestScore', this.bestScore.toString());
                    }
                }
            }
        }
    }
    
    spawnPipe() {
        const minHeight = 50;
        const maxHeight = this.groundY - this.pipeGap - minHeight;
        const topHeight = Math.random() * (maxHeight - minHeight) + minHeight;
        const bottomY = topHeight + this.pipeGap;
        
        this.pipes.push(new Pipe(this.width, topHeight, bottomY));
    }
    
    getNextPipe(bird) {
        for (const pipe of this.pipes) {
            if (pipe.x + this.pipeWidth > bird.x) {
                return pipe;
            }
        }
        return null;
    }
    
    render() {
        // Clear canvas
        this.ctx.clearRect(0, 0, this.width, this.height);
        
        // Draw background gradient
        const gradient = this.ctx.createLinearGradient(0, 0, 0, this.height);
        gradient.addColorStop(0, '#70c5ce');
        gradient.addColorStop(0.75, '#70c5ce');
        gradient.addColorStop(0.75, '#ded895');
        gradient.addColorStop(1, '#ded895');
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.width, this.height);
        
        // Draw pipes
        for (const pipe of this.pipes) {
            pipe.render(this.ctx);
        }
        
        // Draw birds (with transparency for large populations but keep them visible)
        this.ctx.globalAlpha = this.birds.length > 100 ? 0.5 : (this.birds.length > 50 ? 0.7 : 1.0);
        for (const bird of this.birds) {
            bird.render(this.ctx);
        }
        this.ctx.globalAlpha = 1.0;
        
        // Draw ground
        this.ctx.fillStyle = '#5d4037';
        this.ctx.fillRect(0, this.groundY, this.width, this.groundHeight);
        
        // Draw game state messages
        if (this.gameState === 'waiting') {
            this.drawCenteredText('Click or Press Space to Start', this.height / 2 - 50, '#ffffff', '24px');
        } else if (this.gameState === 'gameOver') {
            this.drawCenteredText('Game Over', this.height / 2 - 50, '#ffffff', '36px');
            this.drawCenteredText('Click or Press Space to Restart', this.height / 2, '#ffffff', '18px');
        }
        
        // Update UI
        document.getElementById('score').textContent = this.score;
        document.getElementById('bestScore').textContent = this.bestScore;
        
        // Debug info in top-right corner (when in AI mode)
        if (this.isAIMode) {
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = '12px Arial';
            this.ctx.fillText(`Pipes: ${this.pipes.length}`, this.width - 100, 30);
            this.ctx.fillText(`Timer: ${this.pipeSpawnTimer}`, this.width - 100, 45);
            this.ctx.fillText(`State: ${this.gameState}`, this.width - 100, 60);
            
            // Show learning progress
            const aliveBirds = this.birds.filter(b => b.alive).length;
            this.ctx.fillStyle = aliveBirds > 100 ? '#4CAF50' : aliveBirds > 50 ? '#FFC107' : '#F44336';
            this.ctx.fillText(`Alive: ${aliveBirds}/${this.birds.length}`, this.width - 100, 75);
        }
    }
    
    drawCenteredText(text, y, color, font) {
        this.ctx.fillStyle = color;
        this.ctx.font = font + ' Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(text, this.width / 2, y);
        this.ctx.textAlign = 'left';
    }
}

class Bird {
    constructor(x, y, brain = null) {
        this.x = x;
        this.y = y;
        this.velocity = 0;
        this.radius = 15;
        this.alive = true;
        this.fitness = 0;
        this.brain = brain;
        
        // Visual properties
        this.color = brain ? this.getRandomColor() : '#ffeb3b';
        this.angle = 0;
    }
    
    getRandomColor() {
        // Brighter, more contrasting colors for better visibility
        const colors = [
            '#FF1744', '#E91E63', '#9C27B0', '#673AB7', '#3F51B5', '#2196F3', 
            '#03A9F4', '#00BCD4', '#009688', '#4CAF50', '#8BC34A', '#CDDC39', 
            '#FFEB3B', '#FFC107', '#FF9800', '#FF5722', '#795548', '#9E9E9E',
            '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD',
            '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9', '#F8C471', '#82E0AA'
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    }
    
    jump() {
        this.velocity = -12;
    }
    
    update() {
        if (!this.alive) return;
        
        // Apply gravity
        this.velocity += 0.6; // gravity
        this.y += this.velocity;
        
        // Move bird forward horizontally (for AI progress tracking)
        this.x += 3; // Match faster pipe speed
        
        // Update angle based on velocity
        this.angle = Math.max(-0.5, Math.min(0.5, this.velocity * 0.1));
    }
    
    render(ctx) {
        if (!this.alive) return;
        
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        
        // Draw bird body
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw bird eye
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(5, -5, 6, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = 'black';
        ctx.beginPath();
        ctx.arc(7, -3, 3, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw beak
        ctx.fillStyle = '#ff5722';
        ctx.beginPath();
        ctx.moveTo(this.radius, 0);
        ctx.lineTo(this.radius + 8, -2);
        ctx.lineTo(this.radius + 8, 2);
        ctx.closePath();
        ctx.fill();
        
        ctx.restore();
    }
}

class Pipe {
    constructor(x, topHeight, bottomY) {
        this.x = x;
        this.topHeight = topHeight;
        this.bottomY = bottomY;
        this.width = 80;
        this.passed = false;
        this.speed = 3;
    }
    
    update() {
        this.x -= this.speed;
    }
    
    render(ctx) {
        // Draw top pipe
        ctx.fillStyle = '#4caf50';
        ctx.fillRect(this.x, 0, this.width, this.topHeight);
        
        // Draw top pipe cap
        ctx.fillStyle = '#2e7d32';
        ctx.fillRect(this.x - 5, this.topHeight - 30, this.width + 10, 30);
        
        // Draw bottom pipe
        ctx.fillStyle = '#4caf50';
        ctx.fillRect(this.x, this.bottomY, this.width, ctx.canvas.height - this.bottomY);
        
        // Draw bottom pipe cap
        ctx.fillStyle = '#2e7d32';
        ctx.fillRect(this.x - 5, this.bottomY, this.width + 10, 30);
    }
}