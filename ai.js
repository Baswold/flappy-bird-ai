class NeuralNetwork {
    constructor(inputNodes, hiddenNodes, outputNodes) {
        this.inputNodes = inputNodes;
        this.hiddenNodes = hiddenNodes;
        this.outputNodes = outputNodes;
        
        // Initialize weights and biases with better scaling
        this.weightsInputHidden = tf.randomNormal([this.inputNodes, this.hiddenNodes], 0, 0.5);
        this.weightsHiddenOutput = tf.randomNormal([this.hiddenNodes, this.outputNodes], 0, 0.5);
        this.biasHidden = tf.randomNormal([this.hiddenNodes], 0, 0.1);
        this.biasOutput = tf.randomNormal([this.outputNodes], 0, 0.1);
        
        this.learningRate = 0.2; // Faster learning
    }
    
    predict(inputs) {
        return tf.tidy(() => {
            // Convert inputs to tensor
            const inputTensor = tf.tensor2d([inputs]);
            
            // Forward propagation
            const hiddenInputs = inputTensor.matMul(this.weightsInputHidden).add(this.biasHidden);
            const hiddenOutputs = hiddenInputs.sigmoid();
            
            const finalInputs = hiddenOutputs.matMul(this.weightsHiddenOutput).add(this.biasOutput);
            const finalOutputs = finalInputs.sigmoid();
            
            return finalOutputs.dataSync()[0];
        });
    }
    
    copy() {
        const copy = new NeuralNetwork(this.inputNodes, this.hiddenNodes, this.outputNodes);
        
        copy.weightsInputHidden.dispose();
        copy.weightsHiddenOutput.dispose();
        copy.biasHidden.dispose();
        copy.biasOutput.dispose();
        
        copy.weightsInputHidden = tf.clone(this.weightsInputHidden);
        copy.weightsHiddenOutput = tf.clone(this.weightsHiddenOutput);
        copy.biasHidden = tf.clone(this.biasHidden);
        copy.biasOutput = tf.clone(this.biasOutput);
        
        return copy;
    }
    
    mutate(mutationRate) {
        this.weightsInputHidden = this.mutateWeights(this.weightsInputHidden, mutationRate);
        this.weightsHiddenOutput = this.mutateWeights(this.weightsHiddenOutput, mutationRate);
        this.biasHidden = this.mutateWeights(this.biasHidden, mutationRate);
        this.biasOutput = this.mutateWeights(this.biasOutput, mutationRate);
    }
    
    mutateWeights(weights, mutationRate) {
        return tf.tidy(() => {
            const randomTensor = tf.randomUniform(weights.shape);
            const shouldMutate = randomTensor.less(tf.scalar(mutationRate));
            const mutations = tf.randomNormal(weights.shape).mul(tf.scalar(0.3)); // Stronger mutations for faster learning
            return weights.add(shouldMutate.mul(mutations));
        });
    }
    
    dispose() {
        this.weightsInputHidden.dispose();
        this.weightsHiddenOutput.dispose();
        this.biasHidden.dispose();
        this.biasOutput.dispose();
    }
}

class GeneticAlgorithm {
    constructor(populationSize, mutationRate) {
        this.populationSize = populationSize;
        this.mutationRate = mutationRate;
        this.generation = 1;
        this.population = [];
        this.bestFitness = 0;
        this.bestBrain = null;
        
        this.initializePopulation();
    }
    
    initializePopulation() {
        this.population = [];
        for (let i = 0; i < this.populationSize; i++) {
            const brain = new NeuralNetwork(4, 16, 1); // 4 inputs, 16 hidden neurons, 1 output (optimized brain)
            this.population.push(brain);
        }
    }
    
    nextGeneration(birds) {
        // Calculate fitness for each bird
        const fitnessScores = birds.map(bird => bird.fitness || 0);
        const maxFitness = Math.max(...fitnessScores);
        const avgFitness = fitnessScores.reduce((sum, f) => sum + f, 0) / fitnessScores.length;
        
        console.log(`🧬 Generation ${this.generation} complete. Max: ${maxFitness.toFixed(0)}, Avg: ${avgFitness.toFixed(0)}`);
        
        if (maxFitness > this.bestFitness) {
            this.bestFitness = maxFitness;
            const bestIndex = fitnessScores.indexOf(maxFitness);
            if (this.bestBrain) {
                this.bestBrain.dispose();
            }
            this.bestBrain = birds[bestIndex].brain.copy();
            console.log(`🏆 New record! Best fitness: ${maxFitness.toFixed(0)}`);
        }
        
        // Sort birds by fitness
        const sortedBirds = birds
            .map((bird, index) => ({ bird, fitness: fitnessScores[index] }))
            .sort((a, b) => b.fitness - a.fitness);
        
        // Create new population with improved breeding strategy
        const newPopulation = [];

        // Keep top 30% as elites (minimal mutation for diversity)
        const eliteCount = Math.floor(this.populationSize * 0.3);
        for (let i = 0; i < eliteCount; i++) {
            const elite = sortedBirds[i].bird.brain.copy();
            if (i > 0) {
                // Very light mutation for non-best elites to add diversity
                elite.mutate(this.mutationRate * 0.1);
            }
            newPopulation.push(elite);
        }

        // Create 40% through crossover of top performers
        const crossoverCount = Math.floor(this.populationSize * 0.4);
        for (let i = 0; i < crossoverCount; i++) {
            const parent1 = this.selectParent(sortedBirds.slice(0, Math.floor(this.populationSize * 0.4)));
            const parent2 = this.selectParent(sortedBirds.slice(0, Math.floor(this.populationSize * 0.4)));
            const child = this.crossover(parent1, parent2);
            child.mutate(this.mutationRate * 0.3); // Moderate mutation for crossover children
            newPopulation.push(child);
        }

        // Create remaining 30% through mutation of good performers
        const remainingCount = this.populationSize - newPopulation.length;
        for (let i = 0; i < remainingCount; i++) {
            const parent = this.selectParent(sortedBirds.slice(0, Math.floor(this.populationSize * 0.6)));
            const child = parent.copy();
            child.mutate(this.mutationRate * 1.5); // Stronger mutation for exploration
            newPopulation.push(child);
        }
        
        // Dispose old population
        this.population.forEach(brain => brain.dispose());
        this.population = newPopulation;
        this.generation++;
        
        return this.population;
    }
    
    selectParent(sortedBirds) {
        // Tournament selection from sorted birds
        const tournamentSize = Math.min(5, sortedBirds.length);
        let bestFitness = -1;
        let bestBird = null;
        
        for (let i = 0; i < tournamentSize; i++) {
            const randomIndex = Math.floor(Math.random() * Math.min(sortedBirds.length, 20)); // Focus on top 20
            const candidate = sortedBirds[randomIndex];
            if (candidate.fitness > bestFitness) {
                bestFitness = candidate.fitness;
                bestBird = candidate;
            }
        }
        
        return bestBird.bird.brain;
    }
    
    crossover(parent1, parent2) {
        const child = new NeuralNetwork(parent1.inputNodes, parent1.hiddenNodes, parent1.outputNodes);
        
        // Dispose child's random weights
        child.weightsInputHidden.dispose();
        child.weightsHiddenOutput.dispose();
        child.biasHidden.dispose();
        child.biasOutput.dispose();
        
        // Crossover weights and biases
        child.weightsInputHidden = this.crossoverWeights(parent1.weightsInputHidden, parent2.weightsInputHidden);
        child.weightsHiddenOutput = this.crossoverWeights(parent1.weightsHiddenOutput, parent2.weightsHiddenOutput);
        child.biasHidden = this.crossoverWeights(parent1.biasHidden, parent2.biasHidden);
        child.biasOutput = this.crossoverWeights(parent1.biasOutput, parent2.biasOutput);
        
        return child;
    }
    
    crossoverWeights(weights1, weights2) {
        return tf.tidy(() => {
            // Random crossover mask (50-50 blend of parent genes)
            const mask = tf.randomUniform(weights1.shape).greater(tf.scalar(0.5));
            const invertedMask = mask.logicalNot();
            
            return weights1.mul(mask.cast('float32')).add(weights2.mul(invertedMask.cast('float32')));
        });
    }
    
    getBestBrain() {
        return this.bestBrain ? this.bestBrain.copy() : this.population[0].copy();
    }
}

class AIController {
    constructor(game) {
        this.game = game;
        this.geneticAlgorithm = new GeneticAlgorithm(50, 0.15); // 50 birds, 15% mutation rate
        this.isTraining = false;
        this.generationTimer = 0;
        this.maxGenerationTime = 8000; // 8 seconds max per generation (more time with fewer birds)
        this.setupEventListeners();
    }
    
    setupEventListeners() {
        document.getElementById('startAI').addEventListener('click', () => this.startTraining());
        document.getElementById('stopAI').addEventListener('click', () => this.stopTraining());
        document.getElementById('resetAI').addEventListener('click', () => this.resetAI());
    }
    
    startTraining() {
        this.isTraining = true;
        this.game.isAIMode = true;
        
        // Spawn AI birds BEFORE starting the game
        this.spawnAIBirds();
        console.log(`Spawned ${this.game.birds.length} AI birds for generation ${this.geneticAlgorithm.generation}`);
        
        // Now start the game (won't override birds because isAIMode is true)
        this.game.startGame();
        
        document.getElementById('startAI').disabled = true;
        document.getElementById('stopAI').disabled = false;
        
        this.generationTimer = 0;
    }
    
    stopTraining() {
        this.isTraining = false;
        this.game.isAIMode = false;
        this.game.resetGame();
        
        document.getElementById('startAI').disabled = false;
        document.getElementById('stopAI').disabled = true;
    }
    
    resetAI() {
        this.stopTraining();
        this.geneticAlgorithm = new GeneticAlgorithm(50, 0.15);
        this.updateUI();
    }
    
    spawnAIBirds() {
        this.game.birds = [];
        console.log(`Creating ${this.geneticAlgorithm.populationSize} birds`);
        
        for (let i = 0; i < this.geneticAlgorithm.populationSize; i++) {
            const brain = this.geneticAlgorithm.population[i];
            const bird = new Bird(100, this.game.height / 2, brain);
            bird.id = i; // Add ID for debugging
            this.game.birds.push(bird);
        }
        
        console.log(`Actually created ${this.game.birds.length} birds`);
    }
    
    update() {
        if (!this.isTraining) {
            console.log("AI training is not active");
            return;
        }
        
        this.generationTimer++;
        
        // Update AI decisions for each bird
        let decisionsCount = 0;
        let aliveCount = 0;
        
        for (const bird of this.game.birds) {
            if (bird.alive) {
                aliveCount++;
                if (bird.brain) {
                    const inputs = this.getInputsForBird(bird);
                    const output = bird.brain.predict(inputs);

                    // Deterministic jump threshold for consistent learning
                    if (output > 0.5) {
                        bird.jump();
                    }
                    decisionsCount++;
                }
            }
        }
        
        // Debug output every 120 frames (roughly 2 seconds) - less spam
        if (this.generationTimer % 120 === 0) {
            console.log(`🧠 Gen ${this.geneticAlgorithm.generation}, Frame ${this.generationTimer}: ${aliveCount}/${this.game.birds.length} birds alive, ${decisionsCount} decisions made`);
        }
        
        // Failsafe: If no birds for too long, force respawn
        if (totalBirds === 0 && this.isTraining) {
            console.log("🚨 Emergency respawn: No birds detected!");
            this.spawnAIBirds();
            return;
        }
        
        // Check if generation should end
        const aliveBirds = this.game.birds.filter(bird => bird.alive);
        const totalBirds = this.game.birds.length;
        
        if (aliveBirds.length === 0 && totalBirds > 0) {
            console.log(`💀 All ${totalBirds} birds are dead. Starting next generation...`);
            // Small delay to see the result before transitioning
            setTimeout(() => {
                this.nextGeneration();
            }, 500);
        } else if (this.generationTimer > this.maxGenerationTime) {
            console.log("⏰ Generation timeout, starting next generation");
            // Calculate fitness for remaining alive birds
            for (const bird of this.game.birds) {
                if (bird.alive) {
                    bird.fitness = this.game.calculateFitness(bird);
                }
            }
            this.nextGeneration();
        }
        
        this.updateUI();
    }
    
    getInputsForBird(bird) {
        const nextPipe = this.game.getNextPipe(bird);
        
        if (!nextPipe) {
            // When no pipe, return neutral values
            return [
                bird.y / this.game.height,  // Bird position
                (bird.velocity + 15) / 30,  // Velocity normalized (-15 to 15 -> 0 to 1)
                1.0,                        // Max distance when no pipe
                0.5                         // Neutral gap position
            ];
        }
        
        // Calculate gap center
        const gapCenter = (nextPipe.topHeight + nextPipe.bottomY) / 2;
        const gapSize = nextPipe.bottomY - nextPipe.topHeight;
        
        // Normalize inputs between 0 and 1
        const inputs = [
            bird.y / this.game.height,                           // Bird vertical position (0-1)
            (bird.velocity + 15) / 30,                          // Bird velocity normalized (-15 to +15 -> 0 to 1)
            Math.max(0, (nextPipe.x - bird.x)) / this.game.width, // Horizontal distance to pipe (0-1)
            gapCenter / this.game.height                         // Vertical center of gap (0-1)
        ];
        
        // Clamp inputs between 0 and 1 and verify
        const clampedInputs = inputs.map(input => Math.max(0, Math.min(1, isNaN(input) ? 0.5 : input)));
        return clampedInputs;
    }
    
    nextGeneration() {
        // Make sure all birds have fitness calculated
        for (const bird of this.game.birds) {
            if (bird.fitness === undefined || bird.fitness === 0) {
                bird.fitness = this.game.calculateFitness(bird);
            }
        }
        
        console.log(`Generation ${this.geneticAlgorithm.generation} ended. Evolving...`);
        const newBrains = this.geneticAlgorithm.nextGeneration(this.game.birds);
        
        // Reset game state but keep AI mode
        this.game.pipes = [];
        this.game.score = 0;
        this.game.pipeSpawnTimer = 0;
        this.game.gameState = 'playing';
        this.game.isAIMode = true; // Ensure AI mode stays on
        
        // Create new birds with evolved brains
        this.game.birds = [];
        for (let i = 0; i < newBrains.length; i++) {
            const bird = new Bird(100, this.game.height / 2, newBrains[i]);
            bird.id = i;
            this.game.birds.push(bird);
        }
        
        this.generationTimer = 0;
        console.log(`🐣 Generation ${this.geneticAlgorithm.generation} started with ${this.game.birds.length} fresh birds`);
        
        // Ensure training continues
        if (!this.isTraining) {
            console.log("⚠️ Warning: Training was stopped, restarting...");
            this.isTraining = true;
        }
        
        // Force a render to show the new birds immediately
        this.game.render();
    }
    
    updateUI() {
        if (!this.isTraining) return;
        
        document.getElementById('generation').textContent = this.geneticAlgorithm.generation;
        document.getElementById('birdsAlive').textContent = this.game.birds.filter(bird => bird.alive).length;
        document.getElementById('bestFitness').textContent = Math.round(this.geneticAlgorithm.bestFitness);
        document.getElementById('learningRate').textContent = '0.1';
        document.getElementById('mutationRate').textContent = (this.geneticAlgorithm.mutationRate * 100).toFixed(1) + '%';
    }
}