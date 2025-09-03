// AI API Configuration - Easy to switch between providers
const AI_CONFIG = {
    // Set the active provider: 'mistral' or 'gemini'
    activeProvider: 'mistral',
    
    mistral: {
        apiKey: 'i8h15GMsuEs5ZzeCNcnQmgiim6sa7FHo', // Replace with your Mistral API key
        endpoint: 'https://api.mistral.ai/v1/chat/completions',
        model: 'mistral-medium'
    },
    
    gemini: {
        apiKey: 'AIzaSyCtDwJcsFzRpHUN4RxB5hKofmYZFxk8wYM',
        endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent',
        model: 'gemini-1.5-flash'
    }
};

// Helper function to switch AI providers
function switchAIProvider(provider) {
    if (provider === 'mistral' || provider === 'gemini') {
        AI_CONFIG.activeProvider = provider;
        console.log(`Switched to ${provider.toUpperCase()} API`);
        return true;
    } else {
        console.error('Invalid provider. Use "mistral" or "gemini"');
        return false;
    }
}

// Helper function to update API keys
function updateAPIKey(provider, newKey) {
    if (AI_CONFIG[provider]) {
        AI_CONFIG[provider].apiKey = newKey;
        console.log(`Updated ${provider.toUpperCase()} API key`);
        return true;
    } else {
        console.error(`Invalid provider: ${provider}`);
        return false;
    }
}

let app, auth, db;


function initializeFirebase() {
    if (typeof window.firebaseConfig === 'undefined') {
        console.error('Firebase config not loaded. Make sure config.js is included before this script.');
        return;
    }
    
    try {
        // Get Firebase configuration from config file
        const firebaseConfig = window.firebaseConfig;
        
        // Initialize Firebase
        app = firebase.initializeApp(firebaseConfig);
        auth = firebase.auth();
        db = firebase.firestore();
        
        console.log('Firebase initialized successfully');
        
        // Set up auth state listener after Firebase is initialized
        auth.onAuthStateChanged(user => {
            if (user) {
                // User is logged in
                authContainer.classList.add('hidden');
                signupContainer.classList.add('hidden');
                appContainer.classList.remove('hidden');
                
                // Load user's saved questions
                loadUserQuestions(user.uid);
            } else {
                // User is logged out
                appContainer.classList.add('hidden');
                authContainer.classList.remove('hidden');
                
                // Clear question inputs when user logs out
                clearQuestionInputs();
            }
        });

        // Initialize the app after Firebase is ready
        initializeApp();
    } catch (error) {
        console.error('Error initializing Firebase:', error);
    }
}

// Initialize the main application
function initializeApp() {
    // Initialize DOM elements first
    initializeDOMElements();
    
    // Setup event listeners and other initialization code
    setupEventListeners();
}

function setupEventListeners() {
    // Event Listeners for switching between login and signup
    const showSignupBtn = document.getElementById('show-signup');
    const showLoginBtn = document.getElementById('show-login');
    
    if (showSignupBtn) {
        showSignupBtn.addEventListener('click', () => {
            authContainer.classList.add('hidden');
            signupContainer.classList.remove('hidden');
        });
    }
    
    if (showLoginBtn) {
        showLoginBtn.addEventListener('click', () => {
            signupContainer.classList.add('hidden');
            authContainer.classList.remove('hidden');
        });
    }
    
    // Wire Up the Signup Button
    if (signupButton) {
        signupButton.addEventListener('click', async () => {
            const email = signupEmail.value;
            const password = signupPassword.value;

            try {
                await auth.createUserWithEmailAndPassword(email, password);
                alert('Signup successful!');
            } catch (error) {
                alert(`Signup failed: ${error.message}`);
            }
        });
    }

    // Wire Up the Login Button
    if (loginButton) {
        loginButton.addEventListener('click', async () => {
            const email = loginEmail.value;
            const password = loginPassword.value;

            try {
                await auth.signInWithEmailAndPassword(email, password);
                alert('Login successful!');
            } catch (error) {
                alert(`Login failed: ${error.message}`);
            }
        });
    }

    // Wire Up the Logout Button
    if (logoutButton) {
        logoutButton.addEventListener('click', async () => {
            try {
                await auth.signOut();
                alert('Logout successful!');
            } catch (error) {
                alert(`Logout failed: ${error.message}`);
            }
        });
    }

    // Wire Up the Save Questions Button
    if (saveQuestionsButton) {
        saveQuestionsButton.addEventListener('click', async () => {
            // Check if user is logged in
            if (!auth.currentUser) {
                alert('Please log in first to save configuration.');
                return;
            }

            // Get values from input fields
            const ilpBatch = ilpBatchInput.value.trim();
            const q1 = q1Input.value.trim();
            const q2 = q2Input.value.trim();
            const q3 = q3Input.value.trim();
            const q4 = q4Input.value.trim();

            // Validate that at least ILP batch and one question are entered
            if (!ilpBatch || (!q1 && !q2 && !q3 && !q4)) {
                alert('Please enter ILP batch and at least one question before saving.');
                return;
            }

            try {
                // Get current user's UID
                const userId = auth.currentUser.uid;
                
                // Create the user settings document
                const userConfig = {
                    ilpBatch: ilpBatch,
                    q1: q1,
                    q2: q2,
                    q3: q3,
                    q4: q4,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                };

                // Save to Firestore using user's UID as document ID
                await db.collection('userSetting').doc(userId).set(userConfig);
                
                alert('Configuration saved successfully!');
            } catch (error) {
                alert(`Failed to save configuration: ${error.message}`);
            }
        });
    }

    // Wire Up the Excel File Input
    if (csvFileInput) {
        csvFileInput.addEventListener('change', (event) => {
            const file = event.target.files[0];
            
            // Hide trainer selection when new file is selected
            trainerSelection.classList.add('hidden');
            
            if (!file) {
                console.log('No file selected');
                return;
            }
            
            // Check if the file is Excel
            const fileName = file.name.toLowerCase();
            const isExcel = fileName.endsWith('.xlsx') || fileName.endsWith('.xls');
            
            if (!isExcel) {
                alert('Please select an Excel file (.xlsx, .xls)');
                event.target.value = ''; // Clear the input
                return;
            }
            
            console.log('Excel file selected:', file.name);
            parseExcelFile(file);
        });
    }

    // Wire Up the Generate Report Button
    if (generateReportButton) {
        generateReportButton.addEventListener('click', async () => {
            // Show loading state
            const originalText = generateReportButton.textContent;
            generateReportButton.textContent = 'Generating Report... Please wait';
            generateReportButton.disabled = true;
            
            try {
                // First, calculate the scores (this includes waiting for Gemini API).
                console.log('Starting calculation with Gemini API...');
                const result = await calculateOverallScores();

                // If calculation is successful, generate the PDF using HTML/CSS approach.
                if (result) {
                    console.log('Calculation complete. Gemini summary status:', result.geminiSummary ? 'Available' : 'Not available');
                    // Store result globally for preview window access
                    window.calculationResults = result;
                    await generateModernHTML2PDF(result);
                } else {
                    // The calculateOverallScores function already shows alerts for specific errors.
                    console.error('PDF generation aborted because calculation failed.');
                }
            } catch (error) {
                console.error('Error during report generation:', error);
                alert('Error generating report. Please check the console for details.');
            } finally {
                // Reset button state
                generateReportButton.textContent = originalText;
                generateReportButton.disabled = false;
            }
        });
    }
}

// Initialize Firebase when DOM and config are ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeFirebase);
} else {
    initializeFirebase();
}

// DOM Elements - will be initialized after DOM is ready
let authContainer, signupContainer, appContainer, trainerSelection, trainerDropdown;
let loginButton, signupButton, logoutButton, saveQuestionsButton, csvFileInput, generateReportButton;
let loginEmail, loginPassword, signupEmail, signupPassword;
let ilpBatchInput, q1Input, q2Input, q3Input, q4Input;

function initializeDOMElements() {
    authContainer = document.getElementById('auth-container');
    signupContainer = document.getElementById('signup-container');
    appContainer = document.getElementById('app-container');
    trainerSelection = document.getElementById('trainer-selection');
    trainerDropdown = document.getElementById('trainer-dropdown');
    
    // Button elements
    loginButton = document.getElementById('login-button');
    signupButton = document.getElementById('signup-button');
    logoutButton = document.getElementById('logout-button');
    saveQuestionsButton = document.getElementById('save-questions');
    csvFileInput = document.getElementById('csv-file');
    generateReportButton = document.getElementById('generate-report');
    
    // Input elements
    loginEmail = document.getElementById('login-email');
    loginPassword = document.getElementById('login-password');
    signupEmail = document.getElementById('signup-email');
    signupPassword = document.getElementById('signup-password');
    
    // Question input fields
    ilpBatchInput = document.getElementById('ilp-batch');
    q1Input = document.getElementById('q1');
    q2Input = document.getElementById('q2');
    q3Input = document.getElementById('q3');
    q4Input = document.getElementById('q4');
}

// Function to parse Excel files using SheetJS
function parseExcelFile(file) {
    console.log('Parsing Excel file...');
    
    const reader = new FileReader();
    
    reader.onload = function(e) {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            
            // Get the first worksheet
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            
            console.log('Available sheets:', workbook.SheetNames);
            console.log('Using sheet:', firstSheetName);
            
            // Convert to JSON with headers
            const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
                // header: 1, // Get as array of arrays first
                defval: '' // Default value for empty cells
            });
            
            if (jsonData.length === 0) {
                console.warn('No data found in Excel file');
                alert('No data found in Excel file');
                return;
            }
            
            // First row contains headers
            const headers = Object.keys(jsonData[0]);

            console.log('Excel parsing completed');
            console.log('Headers:', headers);
            console.log('Data:', jsonData);
            
            // Analyze the sheet format and set up UI accordingly
            analyzeSheetFormat(headers, jsonData);
            
        } catch (error) {
            console.error('Error parsing Excel file:', error);
            alert('Error parsing Excel file. Please check the file format.');
        }
    };
    
    reader.onerror = function(error) {
        console.error('Error reading file:', error);
        alert('Error reading file.');
    };
    
    reader.readAsArrayBuffer(file);
}

// Function to analyze sheet format and determine if it's phase or individual feedback
function analyzeSheetFormat(headers, data) {
    console.log('Analyzing sheet format...');
    console.log('Headers received:', headers);
    
    // Pattern to match trainer names followed by any number (e.g., "John1", "Mary2", "suneesh thampi 10")
    // Modified to handle names with spaces followed by optional space and any digits
    const trainerPattern = /^(.+?)\s*(\d+)$/;
    const trainerNames = [];
    
    // Generic patterns to exclude (these are not trainer names)
    const excludePatterns = ['name', 'column', 'field', 'data', 'value', 'item', 'entry'];
    
    // Check all headers in a single loop
    headers.forEach(header => {
        console.log('Checking header:', header);
        
        // Check if this header matches the pattern with number
        const match = header.match(trainerPattern);
        if (match) {
            console.log('Pattern match found:', match);
            const trainerName = match[1].trim().toLowerCase();
            const number = parseInt(match[2]);
            
            // Check if this is a generic pattern that should be excluded
            const isGenericPattern = excludePatterns.some(pattern => 
                trainerName === pattern || trainerName.startsWith(pattern)
            );
            
            if (isGenericPattern) {
                console.log('Excluding generic pattern:', header, '- detected as:', trainerName);
            } else {
                // Only add non-generic trainer names
                const originalTrainerName = match[1].trim();
                if (originalTrainerName && !trainerNames.includes(originalTrainerName)) {
                    trainerNames.push(originalTrainerName);
                    console.log('Added trainer name from numbered pattern:', originalTrainerName);
                }
            }
        } else {
            // Check if this is a base trainer name (without number) that has numbered versions
            const potentialTrainer = header.trim();
            const hasValidNumberedVersions = headers.some(h => {
                const match = h.match(/^(.+?)\s*(\d+)$/);
                if (match) {
                    const baseName = match[1].trim();
                    return baseName === potentialTrainer;
                }
                return false;
            });
            
            if (hasValidNumberedVersions) {
                const trainerNameLower = potentialTrainer.toLowerCase();
                const isGenericPattern = excludePatterns.some(pattern => 
                    trainerNameLower === pattern || trainerNameLower.startsWith(pattern)
                );
                
                if (!isGenericPattern && !trainerNames.includes(potentialTrainer)) {
                    trainerNames.push(potentialTrainer);
                    console.log('Added base trainer name:', potentialTrainer);
                }
            } else {
                console.log('No pattern match for:', header);
            }
        }
    });
    
    console.log('Final trainer names array:', trainerNames);
    
    if (trainerNames.length > 0) {
        // Phase feedback sheet detected
        console.log('Phase feedback sheet detected');
        console.log('Trainer names found:', trainerNames);
        setupPhaseSelection(trainerNames, headers, data);
    } else {
        // Individual feedback sheet detected
        console.log('Individual feedback sheet detected - no valid trainer patterns found');
        setupIndividualSelection(headers, data);
    }
}

// Function to setup UI for phase feedback (dropdown selection)
function setupPhaseSelection(trainerNames, headers, data) {
    console.log('Setting up phase selection...');
    console.log('trainerSelection element:', trainerSelection);
    
    if (!trainerSelection) {
        console.error('trainerSelection element not found!');
        return;
    }

    // Store data immediately so we know a file has been parsed
    window.sheetType = 'phase';
    window.sheetData = data;
    window.sheetHeaders = headers;
    
    // Clear any existing content
    trainerSelection.innerHTML = '';
    
    // Create label
    const label = document.createElement('label');
    label.setAttribute('for', 'trainer-dropdown');
    label.textContent = 'Select Trainer:';
    label.style.color = '#e0e0e0';
    label.style.display = 'block';
    label.style.marginBottom = '0.5rem';
    
    // Create dropdown
    const dropdown = document.createElement('select');
    dropdown.id = 'trainer-dropdown';
    dropdown.style.backgroundColor = '#3d3d3d';
    dropdown.style.color = '#e0e0e0';
    dropdown.style.border = '1px solid #555';
    dropdown.style.padding = '0.5rem';
    dropdown.style.borderRadius = '4px';
    dropdown.style.width = '100%';
    dropdown.style.marginBottom = '1rem';
    dropdown.disabled = false; // Enable for phase selection
    
    // Add default option
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = 'Select a trainer...';
    dropdown.appendChild(defaultOption);
    
    // Add trainer options
    trainerNames.forEach(trainer => {
        const option = document.createElement('option');
        option.value = trainer;
        option.textContent = trainer;
        dropdown.appendChild(option);
    });
    
    // Add event listener for selection
    dropdown.addEventListener('change', (e) => {
        const selectedTrainer = e.target.value;
        if (selectedTrainer) {
            console.log('Selected trainer:', selectedTrainer);
            // Store the selection for later use
            window.selectedTrainer = selectedTrainer;
        }
    });
    
    // Append to trainer selection div
    trainerSelection.appendChild(label);
    trainerSelection.appendChild(dropdown);
    
    // Show the trainer selection
    trainerSelection.classList.remove('hidden');
    
    console.log('Phase selection UI created successfully - dropdown enabled');
}

// Function to setup UI for individual feedback (input field)
function setupIndividualSelection(headers, data) {
    console.log('Setting up individual selection...');
    console.log('trainerSelection element:', trainerSelection);
    
    if (!trainerSelection) {
        console.error('trainerSelection element not found!');
        return;
    }
    
    // Clear any existing content
    trainerSelection.innerHTML = '';
    console.log('Cleared existing trainer selection content');
    
    // Create input label
    const inputLabel = document.createElement('label');
    inputLabel.setAttribute('for', 'trainer-input');
    inputLabel.textContent = 'Enter Trainer Name:';
    inputLabel.style.color = '#e0e0e0';
    inputLabel.style.display = 'block';
    inputLabel.style.marginBottom = '0.5rem';
    
    // Create input field
    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'trainer-input';
    input.placeholder = 'Enter trainer name...';
    input.style.width = '95%';
    input.style.padding = '0.5rem';
    input.style.marginBottom = '1rem';
    input.style.border = '1px solid #555';
    input.style.borderRadius = '4px';
    input.style.backgroundColor = '#3d3d3d';
    input.style.color = '#e0e0e0';
    
    // Add event listener for input
    input.addEventListener('input', (e) => {
        const trainerName = e.target.value.trim();
        if (trainerName) {
            console.log('Trainer name entered:', trainerName);
            // Store the selection for later use
            window.selectedTrainer = trainerName;
            // The rest of the data is already on window
        }
    });
    
    // Append elements to trainer selection div
    trainerSelection.appendChild(inputLabel);
    trainerSelection.appendChild(input);
    
    // Show the trainer selection
    trainerSelection.classList.remove('hidden');
    
    console.log('Individual selection UI created successfully - text input only');
    
    // Store data immediately
    window.sheetType = 'individual';
    window.sheetData = data;
    window.sheetHeaders = headers;
}

// Function to log parsed data in a consistent format
function logParsedData(headers, data) {
    console.log('Column headers:', headers);
    console.log('Number of rows (excluding header):', data.length);
    console.log('First few rows of data:', data.slice(0, 3));
    console.log('All data:', data);
}

// Function to calculate scores for phase feedback (per trainer)
async function calculatePhaseScores(selectedTrainer, headers, data) {
    console.log('Calculating phase scores for trainer:', selectedTrainer);
    
    // Rating mapping
    const ratingScores = {
        'excellent': 5,
        'very good': 4,
        'good': 3,
        'satisfactory': 2,
        'poor': 1
    };
    
    // Extract feedback comments for Gemini summarization
    const feedbackData = extractFeedbackComments(headers, data);
    let geminiSummary = null;
    
    if (feedbackData.positiveComments.length > 0 || feedbackData.improvementComments.length > 0) {
        console.log('Calling Gemini API for feedback summarization...');
        geminiSummary = await summarizeWithGemini(feedbackData.positiveComments, feedbackData.improvementComments);
    }
    
    // Find columns for the selected trainer (including base name and numbered versions)
    const trainerColumns = [];
    
    // First, look for the base trainer name (corresponds to Q1)
    if (headers.includes(selectedTrainer)) {
        trainerColumns.push(selectedTrainer);
    }
    
    // Then, look for all numbered versions dynamically
    const numberedColumns = [];
    
    // Find all headers that match the trainer name followed by any number
    headers.forEach(header => {
        const match = header.match(/^(.+?)\s*(\d+)$/);
        if (match) {
            const baseName = match[1].trim();
            const number = parseInt(match[2]);
            
            // If this header belongs to our selected trainer
            if (baseName === selectedTrainer) {
                numberedColumns.push({ column: header, number: number });
                console.log(`Found numbered column: "${header}" with number ${number}`);
            }
        }
    });
    
    // Sort numbered columns by their number
    numberedColumns.sort((a, b) => a.number - b.number);
    
    // Add sorted numbered columns to trainer columns
    numberedColumns.forEach(item => {
        trainerColumns.push(item.column);
    });
    
    console.log('All trainer columns found:', trainerColumns);
    console.log('Expected columns: base name + numbered versions');
    
    if (trainerColumns.length === 0) {
        console.error('No columns found for trainer:', selectedTrainer);
        return null;
    }
    
    // Get questions from user configuration (extend as needed for more columns)
    const questions = [
        q1Input.value.trim() || 'Question 1',
        q2Input.value.trim() || 'Question 2', 
        q3Input.value.trim() || 'Question 3',
        q4Input.value.trim() || 'Question 4'
    ];
    
    // Extend questions array if we have more columns than configured questions
    while (questions.length < trainerColumns.length) {
        questions.push(`Question ${questions.length + 1}`);
    }
    
    // Initialize question-wise rating counts - map each trainer column to corresponding question
    const questionRatings = [];
    trainerColumns.forEach((column, index) => {
        // Map columns to questions: 
        // suneesh thampi -> Q1, suneesh thampi1 -> Q2, suneesh thampi2 -> Q3, suneesh thampi3 -> Q4
        // So the question index matches the column index directly
        const questionData = {
            question: questions[index] || `Question ${index + 1}`,
            column: column,
            excellent: 0,
            'very good': 0,
            good: 0,
            satisfactory: 0,
            poor: 0,
            total: 0
        };
        questionRatings.push(questionData);
        console.log(`Mapped: Column "${column}" -> Question ${index + 1}: "${questionData.question}"`);
    });
    
    console.log('Total questions mapped:', questionRatings.length);
    console.log('Question breakdown structure:', questionRatings.map(q => ({ column: q.column, question: q.question })));
    
    // Overall rating counts
    const overallRatingCounts = {
        excellent: 0,
        'very good': 0,
        good: 0,
        satisfactory: 0,
        poor: 0,
        total: 0
    };
    
    let totalScore = 0;
    let totalEntries = 0;
    let traineeCount = data.length;
    
    // Process each row of data
    data.forEach((row, rowIndex) => {
        trainerColumns.forEach((column, columnIndex) => {
            const cellValue = row[column];
            if (cellValue && typeof cellValue === 'string') {
                const rating = cellValue.toLowerCase().trim();
                
                if (ratingScores.hasOwnProperty(rating)) {
                    // Update question-specific counts
                    if (questionRatings[columnIndex]) {
                        questionRatings[columnIndex][rating]++;
                        questionRatings[columnIndex].total++;
                    }
                    
                    // Update overall counts
                    overallRatingCounts[rating]++;
                    overallRatingCounts.total++;
                    
                    totalScore += ratingScores[rating];
                    totalEntries++;
                    
                    console.log(`Row ${rowIndex + 1}, Column ${column}: ${rating} (${ratingScores[rating]} points)`);
                }
            }
        });
    });
    
    // Calculate overall rating
    const overallScore = totalEntries > 0 ? parseFloat((totalScore / totalEntries).toFixed(2)) : 0;
    
    // Create comprehensive trainer data object
    const trainerData = {
        trainerName: selectedTrainer,
        ilpBatch: ilpBatchInput.value.trim() || 'Not specified',
        traineeCount: traineeCount,
        overallScore: overallScore,
        overallRatingCounts: overallRatingCounts,
        questionBreakdown: questionRatings,
        sheetType: 'phase',
        totalScore: totalScore,
        totalEntries: totalEntries,
        columns: trainerColumns,
        geminiSummary: geminiSummary, // Add Gemini summary
        feedbackData: feedbackData, // Add raw feedback data
        generatedAt: new Date().toISOString()
    };
    
    console.log('Phase feedback trainer data object:', trainerData);
    return trainerData;
}

// Function to calculate scores for individual feedback
async function calculateIndividualScores(trainerName, headers, data) {
    console.log('Calculating individual scores for trainer:', trainerName);
    
    // Rating mapping
    const ratingScores = {
        'excellent': 5,
        'very good': 4,
        'good': 3,
        'satisfactory': 2,
        'poor': 1
    };
    
    // Extract feedback comments for Gemini summarization
    const feedbackData = extractFeedbackComments(headers, data);
    let geminiSummary = null;
    
    if (feedbackData.positiveComments.length > 0 || feedbackData.improvementComments.length > 0) {
        console.log('Calling Gemini API for feedback summarization...');
        geminiSummary = await summarizeWithGemini(feedbackData.positiveComments, feedbackData.improvementComments);
    }
    
    // Get questions from user configuration
    const configuredQuestions = [
        q1Input.value.trim() || 'Question 1',
        q2Input.value.trim() || 'Question 2', 
        q3Input.value.trim() || 'Question 3',
        q4Input.value.trim() || 'Question 4'
    ].filter(q => q && q !== 'Question 1' && q !== 'Question 2' && q !== 'Question 3' && q !== 'Question 4');
    
    // For individual feedback, use columns 8-11 (indices 7-10) as questions
    const questionColumns = headers.slice(7, 11); // Get columns 8-11
    console.log('Question columns (8-11):', questionColumns);
    
    // Initialize question ratings for the selected columns only
    const questionRatings = [];
    questionColumns.forEach((header, index) => {
        questionRatings.push({
            question: configuredQuestions[index] || header || `Question ${index + 1}`,
            column: header,
            excellent: 0,
            'very good': 0,
            good: 0,
            satisfactory: 0,
            poor: 0,
            total: 0
        });
    });
    
    // Overall rating counts
    const overallRatingCounts = {
        excellent: 0,
        'very good': 0,
        good: 0,
        satisfactory: 0,
        poor: 0,
        total: 0
    };
    
    let totalScore = 0;
    let totalEntries = 0;
    let traineeCount = data.length;
    
    // Process each row, but only for the question columns (8-11)
    data.forEach((row, rowIndex) => {
        questionColumns.forEach((header, headerIndex) => {
            const cellValue = row[header];
            if (cellValue && typeof cellValue === 'string') {
                const rating = cellValue.toLowerCase().trim();
                
                if (ratingScores.hasOwnProperty(rating)) {
                    // Update question-specific counts
                    if (questionRatings[headerIndex]) {
                        questionRatings[headerIndex][rating]++;
                        questionRatings[headerIndex].total++;
                    }
                    
                    // Update overall counts
                    overallRatingCounts[rating]++;
                    overallRatingCounts.total++;
                    
                    totalScore += ratingScores[rating];
                    totalEntries++;
                    
                    console.log(`Row ${rowIndex + 1}, Column ${header}: ${rating} (${ratingScores[rating]} points)`);
                }
            }
        });
    });
    
    // Calculate overall rating
    const overallScore = totalEntries > 0 ? parseFloat((totalScore / totalEntries).toFixed(2)) : 0;
    
    // Create comprehensive trainer data object
    const trainerData = {
        trainerName: trainerName,
        ilpBatch: ilpBatchInput.value.trim() || 'Not specified',
        traineeCount: traineeCount,
        overallScore: overallScore,
        overallRatingCounts: overallRatingCounts,
        questionBreakdown: questionRatings,
        sheetType: 'individual',
        totalScore: totalScore,
        totalEntries: totalEntries,
        headers: questionColumns, // Only the question columns
        geminiSummary: geminiSummary, // Add Gemini summary
        feedbackData: feedbackData, // Add raw feedback data
        generatedAt: new Date().toISOString()
    };
    
    console.log('Individual feedback trainer data object:', trainerData);
    return trainerData;
}

// Function to calculate overall scores based on sheet type
async function calculateOverallScores() {
    console.log('Calculating overall scores...');
    
    // Check if we have the necessary data
    if (!window.sheetType || !window.sheetData || !window.sheetHeaders) {
        console.error('Missing required data for calculation');
        alert('Please upload and select a file first.');
        return null;
    }
    
    let result = null;
    
    if (window.sheetType === 'phase') {
        // Phase feedback calculation
        if (!window.selectedTrainer) {
            console.error('No trainer selected for phase feedback');
            alert('Please select a trainer first.');
            return null;
        }
        
        result = await calculatePhaseScores(window.selectedTrainer, window.sheetHeaders, window.sheetData);
        
    } else if (window.sheetType === 'individual') {
        // Individual feedback calculation
        if (!window.selectedTrainer) {
            console.error('No trainer name entered for individual feedback');
            alert('Please enter a trainer name first.');
            return null;
        }
        
        result = await calculateIndividualScores(window.selectedTrainer, window.sheetHeaders, window.sheetData);
    }
    
    if (result) {
        // Store results for PDF generation
        window.calculationResults = result;
        console.log('Scores calculated successfully for PDF generation');
    }
    
    return result;
}

// Function to load user's saved questions from Firestore
async function loadUserQuestions(userId) {
    try {
        // Get the user's document from userSetting collection
        const doc = await db.collection('userSetting').doc(userId).get();
        
        if (doc.exists) {
            // Document exists, populate the input fields
            const data = doc.data();
            
            ilpBatchInput.value = data.ilpBatch || '';
            q1Input.value = data.q1 || '';
            q2Input.value = data.q2 || '';
            q3Input.value = data.q3 || '';
            q4Input.value = data.q4 || '';
            
            console.log('User configuration loaded successfully');
        } else {
            // Document doesn't exist, clear the input fields
            clearQuestionInputs();
            console.log('No saved configuration found for user');
        }
    } catch (error) {
        console.error('Error loading user configuration:', error);
        // Clear inputs if there's an error
        clearQuestionInputs();
    }
}

// Generic AI summarization function - supports both Mistral and Gemini
async function summarizeWithAI(positiveComments, improvementComments) {
    const config = AI_CONFIG[AI_CONFIG.activeProvider];
    console.log(`Using ${AI_CONFIG.activeProvider.toUpperCase()} API for summarization...`);
    
    // Prepare the prompt
    const prompt = `
Please analyze the following feedback data and provide a 3-point summary for each category:

POSITIVE FEEDBACK (What went well / things liked about the program):
${positiveComments.join('\n')}

IMPROVEMENT AREAS (What needs improvement / things less liked about the program):
${improvementComments.join('\n')}

Please provide:
1. A 3-point summary of positive feedback
2. A 3-point summary of improvement areas

Format your response as:
POSITIVE HIGHLIGHTS:
• Point 1
• Point 2  
• Point 3

AREAS FOR IMPROVEMENT:
• Point 1
• Point 2
• Point 3

Keep each point concise and specific.`;

    try {
        console.log(`Calling ${AI_CONFIG.activeProvider.toUpperCase()} API with feedback data...`);
        console.log('Positive comments:', positiveComments.length, 'entries');
        console.log('Improvement comments:', improvementComments.length, 'entries');
        
        let response, data, summary;
        
        if (AI_CONFIG.activeProvider === 'mistral') {
            // Mistral API call
            const requestBody = {
                model: config.model,
                messages: [
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                max_tokens: 1000,
                temperature: 0.7
            };
            
            response = await fetch(config.endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${config.apiKey}`
                },
                body: JSON.stringify(requestBody)
            });
            
            if (!response.ok) {
                console.error('Mistral API response not OK:', response.status, response.statusText);
                throw new Error(`Mistral API request failed: ${response.status}`);
            }
            
            data = await response.json();
            console.log('Raw Mistral API response:', data);
            
            if (!data.choices || !data.choices[0] || !data.choices[0].message || !data.choices[0].message.content) {
                console.error('Invalid Mistral API response structure:', data);
                throw new Error('Invalid Mistral API response structure');
            }
            
            summary = data.choices[0].message.content;
            
        } else if (AI_CONFIG.activeProvider === 'gemini') {
            // Gemini API call
            const requestBody = {
                contents: [{
                    parts: [{
                        text: prompt
                    }]
                }]
            };
            
            response = await fetch(`${config.endpoint}?key=${config.apiKey}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody)
            });
            
            if (!response.ok) {
                console.error('Gemini API response not OK:', response.status, response.statusText);
                throw new Error(`Gemini API request failed: ${response.status}`);
            }
            
            data = await response.json();
            console.log('Raw Gemini API response:', data);
            
            if (!data.candidates || !data.candidates[0] || !data.candidates[0].content || !data.candidates[0].content.parts || !data.candidates[0].content.parts[0]) {
                console.error('Invalid Gemini API response structure:', data);
                throw new Error('Invalid Gemini API response structure');
            }
            
            summary = data.candidates[0].content.parts[0].text;
        }
        
        console.log(`${AI_CONFIG.activeProvider.toUpperCase()} API Summary generated successfully:`, summary);
        return summary;
        
    } catch (error) {
        console.error(`Error calling ${AI_CONFIG.activeProvider.toUpperCase()} API:`, error);
        return `Unable to generate summary at this time. Please check your ${AI_CONFIG.activeProvider.toUpperCase()} API key and internet connection.`;
    }
}

// Backward compatibility function (keeps old function name)
async function summarizeWithGemini(positiveComments, improvementComments) {
    return await summarizeWithAI(positiveComments, improvementComments);
}

// Function to extract feedback comments from specific columns
function extractFeedbackComments(headers, data) {
    // Look for feedback columns
    const positiveColumns = headers.filter(header => 
        header.toLowerCase().includes('what went well') || 
        header.toLowerCase().includes('things you most liked') ||
        header.toLowerCase().includes('positive feedback') ||
        header.toLowerCase().includes('liked about the program')
    );
    
    const improvementColumns = headers.filter(header => 
        header.toLowerCase().includes('what needs improvement') || 
        header.toLowerCase().includes('things you less liked') ||
        header.toLowerCase().includes('improvement areas') ||
        header.toLowerCase().includes('less liked about the program')
    );
    
    console.log('Found positive feedback columns:', positiveColumns);
    console.log('Found improvement feedback columns:', improvementColumns);
    
    const positiveComments = [];
    const improvementComments = [];
    
    // Extract comments from data
    data.forEach(row => {
        positiveColumns.forEach(column => {
            const comment = row[column];
            if (comment && typeof comment === 'string' && comment.trim().length > 0) {
                positiveComments.push(comment.trim());
            }
        });
        
        improvementColumns.forEach(column => {
            const comment = row[column];
            if (comment && typeof comment === 'string' && comment.trim().length > 0) {
                improvementComments.push(comment.trim());
            }
        });
    });
    
    console.log(`Extracted ${positiveComments.length} positive comments`);
    console.log(`Extracted ${improvementComments.length} improvement comments`);
    
    return { positiveComments, improvementComments };
}

// Function to clear all input fields
function clearQuestionInputs() {
    ilpBatchInput.value = '';
    q1Input.value = '';
    q2Input.value = '';
    q3Input.value = '';
    q4Input.value = '';
}

// Modern PDF generation function with superior styling
function generateModernPDF(trainerData) {
    console.log('Generating modern, professionally styled PDF:', trainerData);
    console.log('Gemini Summary in PDF generation:', trainerData.geminiSummary);
    
    try {
        // Create new PDF document
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
        
        // PDF dimensions with reduced margins
        const pageWidth = 210;
        const pageHeight = 297;
        const margin = 10; /* Reduced from 15 */
        const contentWidth = pageWidth - (2 * margin);
        
        // Professional color palette
        const primaryColor = [22, 72, 99]; // Deep Blue
        const accentColor = [66, 125, 157]; // Muted Blue
        const textColor = [44, 62, 80]; // Dark Gray
        const lightTextColor = [22, 76, 132]; // Light Gray
        const bgColor = [170, 170, 170]; // Light Background
        
        // Rating colors
        const excellentColor = [46, 204, 113];
        const veryGoodColor = [52, 152, 219];
        const goodColor = [241, 196, 15];
        const satisfactoryColor = [230, 126, 34];
        const poorColor = [231, 76, 60];
        
        // Add custom fonts (optional, but recommended for professional look)
        // doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
        // doc.setFont('Roboto');
        
        // PAGE 1 - Executive Summary
        // Background color for the entire page
        doc.setFillColor(...bgColor);
        doc.rect(0, 0, pageWidth, pageHeight, 'F');
        
        // Header section - further reduced height
        doc.setFillColor(...primaryColor);
        doc.rect(0, 0, pageWidth, 25, 'F'); /* Reduced from 35 */
        
        // Add a subtle pattern or gradient to header (optional)
        doc.setFillColor(255, 255, 255, 0.1);
        doc.rect(0, 0, pageWidth, 25, 'F'); /* Reduced from 35 */
        
        // Main Title
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(18); /* Reduced from 22 */
        doc.setFont('helvetica', 'bold');
        doc.text('Trainer Performance Report', pageWidth/2, 15, { align: 'center' }); /* Adjusted position */
        
        // Subtitle
        doc.setFontSize(9); /* Reduced from 11 */
        doc.setFont('helvetica', 'normal');
        doc.text(`ILP Feedback Analysis: ${trainerData.ilpBatch}`, pageWidth/2, 21, { align: 'center' }); /* Adjusted position */
        
        // Reset text color
        doc.setTextColor(...textColor);
        
        // Key Metrics Section - adjusted position for smaller header
        let yPos = 35; /* Reduced from 50 for smaller header */
        const cardWidth = (contentWidth - 15) / 4; // Reduced spacing between cards
        const cardHeight = 22; /* Further reduced height */
        
        // Card 1: Trainer Name
        drawModernCard(doc, margin, yPos, cardWidth, cardHeight, 'TRAINER', trainerData.trainerName, accentColor);
        
        // Card 2: Trainee Count
        drawModernCard(doc, margin + cardWidth + 5, yPos, cardWidth, cardHeight, 'TRAINEES', trainerData.traineeCount.toString(), accentColor);
        
        // Card 3: Overall Rating
        drawModernCard(doc, margin + (cardWidth + 5) * 2, yPos, cardWidth, cardHeight, 'OVERALL RATING', `${trainerData.overallScore}/5.0`, accentColor);
        
        // Card 4: Total Responses
        drawModernCard(doc, margin + (cardWidth + 5) * 3, yPos, cardWidth, cardHeight, 'RESPONSES', trainerData.totalEntries.toString(), accentColor);
        
        yPos += 35; /* Reduced spacing after cards */
        
        // Detailed Question Analysis on Page 1
        drawModernSectionHeader(doc, margin, yPos, 'Detailed Question Analysis');
        yPos += 10; /* Reduced spacing */
        
        // Display questions in 2x2 grid layout
        yPos = drawQuestionGrid(doc, margin, yPos, contentWidth, trainerData.questionBreakdown, 0, {
            excellent: excellentColor, 'very good': veryGoodColor, good: goodColor, satisfactory: satisfactoryColor, poor: poorColor
        }, bgColor, textColor, margin, pageWidth, pageHeight);
        
        yPos += 20; // Extra spacing before AI summary section
        
        // Add AI-Generated Feedback Summary Section
        console.log('Checking for Gemini summary in PDF generation...');
        console.log('trainerData.geminiSummary exists:', !!trainerData.geminiSummary);
        console.log('trainerData.geminiSummary content:', trainerData.geminiSummary);
        
        if (trainerData.geminiSummary) {
            console.log('Adding Gemini summary to PDF...');
            // Check if we need a new page for the summary section
            if (yPos > 180) {
                doc.addPage();
                // Add background to new page
                doc.setFillColor(...bgColor);
                doc.rect(0, 0, pageWidth, pageHeight, 'F');
                doc.setTextColor(...textColor);
                yPos = 30;
            }
            
            yPos += 20; // Add some space before summary section
            
            // Summary Section Header
            drawModernSectionHeader(doc, margin, yPos, 'AI-Generated Feedback Summary');
            yPos += 20;
            
            // Parse the Gemini summary to extract "What went well" and "What needs improvement"
            const summaryText = trainerData.geminiSummary;
            console.log('Full summary text for debugging:', summaryText);
            console.log('Processing summary text:', summaryText.substring(0, 200) + '...');
            
            // Split the summary into sections - try multiple patterns
            let wentWellMatch = summaryText.match(/(?:What went well|WHAT WENT WELL|POSITIVE FEEDBACK|STRENGTHS):?\s*([\s\S]*?)(?=(?:What needs improvement|WHAT NEEDS IMPROVEMENT|AREAS FOR IMPROVEMENT|IMPROVEMENT)|$)/i);
            let needsImprovementMatch = summaryText.match(/(?:What needs improvement|WHAT NEEDS IMPROVEMENT|AREAS FOR IMPROVEMENT|IMPROVEMENT):?\s*([\s\S]*?)$/i);
            
            console.log('Initial wentWellMatch:', wentWellMatch);
            console.log('Initial needsImprovementMatch:', needsImprovementMatch);
            
            // Try alternative patterns if the first ones don't work
            if (!needsImprovementMatch) {
                // Try different improvement patterns
                needsImprovementMatch = summaryText.match(/(?:Areas for improvement|AREAS FOR IMPROVEMENT|Improvement areas|IMPROVEMENT AREAS|Things to improve|THINGS TO IMPROVE):?\s*([\s\S]*?)$/i);
                console.log('Alternative needsImprovementMatch:', needsImprovementMatch);
            }
            
            // If still no improvement match, try to find it after the positive section
            if (!needsImprovementMatch && wentWellMatch) {
                const remainingText = summaryText.substring(summaryText.indexOf(wentWellMatch[0]) + wentWellMatch[0].length);
                console.log('Remaining text after positive section:', remainingText);
                needsImprovementMatch = [null, remainingText.trim()];
                console.log('Manual needsImprovementMatch:', needsImprovementMatch);
            }
            
            // If the structured format doesn't work, try to split the text more broadly
            if (!wentWellMatch && !needsImprovementMatch) {
                console.log('Structured parsing failed, using full summary text');
                // Try to split by common separators
                const lines = summaryText.split('\n').filter(line => line.trim());
                const midPoint = Math.floor(lines.length / 2);
                wentWellMatch = [null, lines.slice(0, midPoint).join('\n')];
                needsImprovementMatch = [null, lines.slice(midPoint).join('\n')];
            }
            
            console.log('Final What went well match:', !!wentWellMatch, wentWellMatch ? wentWellMatch[1]?.substring(0, 100) : 'N/A');
            console.log('Final What needs improvement match:', !!needsImprovementMatch, needsImprovementMatch ? needsImprovementMatch[1]?.substring(0, 100) : 'N/A');
            
            // What Went Well Section
            if (wentWellMatch && wentWellMatch[1]) {
                console.log('Adding "What Went Well" section to PDF');
                // Section header
                doc.setFontSize(14);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(...primaryColor);
                doc.text('What Went Well', margin, yPos);
                yPos += 10;
                
                // Content
                doc.setFontSize(10);
                doc.setFont('helvetica', 'normal');
                doc.setTextColor(...textColor);
                
                const wentWellText = wentWellMatch[1].trim();
                const wentWellLines = doc.splitTextToSize(wentWellText, contentWidth - 10);
                
                wentWellLines.forEach(line => {
                    if (yPos > 270) { // Check page bounds
                        doc.addPage();
                        doc.setFillColor(...bgColor);
                        doc.rect(0, 0, pageWidth, pageHeight, 'F');
                        doc.setTextColor(...textColor);
                        yPos = 30;
                    }
                    doc.text(line, margin + 5, yPos);
                    yPos += 5;
                });
                
                yPos += 10; // Space between sections
            }
            
            // What Needs Improvement Section
            if (needsImprovementMatch && needsImprovementMatch[1]) {
                console.log('Adding "What Needs Improvement" section to PDF');
                // Check if we need a new page
                if (yPos > 220) {
                    doc.addPage();
                    doc.setFillColor(...bgColor);
                    doc.rect(0, 0, pageWidth, pageHeight, 'F');
                    doc.setTextColor(...textColor);
                    yPos = 30;
                }
                
                // Section header
                doc.setFontSize(14);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(...primaryColor);
                doc.text('What Needs Improvement', margin, yPos);
                yPos += 10;
                
                // Content
                doc.setFontSize(10);
                doc.setFont('helvetica', 'normal');
                doc.setTextColor(...textColor);
                
                const needsImprovementText = needsImprovementMatch[1].trim();
                const needsImprovementLines = doc.splitTextToSize(needsImprovementText, contentWidth - 10);
                
                needsImprovementLines.forEach(line => {
                    if (yPos > 270) { // Check page bounds
                        doc.addPage();
                        doc.setFillColor(...bgColor);
                        doc.rect(0, 0, pageWidth, pageHeight, 'F');
                        doc.setTextColor(...textColor);
                        yPos = 30;
                    }
                    doc.text(line, margin + 5, yPos);
                    yPos += 5;
                });
            }
        } else {
            console.log('No Gemini summary found - skipping AI summary section');
        }
        
        // Footer
        drawModernFooter(doc, pageWidth, pageHeight, lightTextColor);
        
        // Save the PDF
        const timestamp = new Date().toISOString().slice(0,10);
        const fileName = `Trainer_Report_${trainerData.trainerName.replace(/\s+/g, '_')}_${timestamp}.pdf`;
        doc.save(fileName);
        
        console.log('Modern PDF generated successfully');
        alert(`Modern PDF report generated: ${fileName}`);
        
    } catch (error) {
        console.error('Error generating modern PDF:', error);
        alert('Error generating PDF. Please check the console for details.');
    }
}

// Helper functions for modern styling
function drawModernCard(doc, x, y, width, height, title, content, color) {
    // Card shadow
    doc.setFillColor(0, 0, 0, 0.05);
    doc.roundedRect(x + 1, y + 1, width, height, 3, 3, 'F');
    
    // Card background
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x, y, width, height, 3, 3, 'F');
    
    // Title
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(127, 140, 141);
    doc.text(title, x + 8, y + 10);
    
    // Content with line wrapping for long text - bigger font
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(44, 62, 80);
    
    // Split content into multiple lines if it's too long
    const maxWidth = width - 16; // Account for padding
    const lines = doc.splitTextToSize(content, maxWidth);
    
    // Adjust font size if we have multiple lines
    if (lines.length > 1) {
        doc.setFontSize(13);
    }
    
    // Center the text vertically within the available space
    const lineHeight = lines.length > 1 ? 5 : 0;
    const startY = y + 20 + (lines.length > 1 ? -2 : 0);
    
    lines.forEach((line, index) => {
        if (index < 2) { // Limit to 2 lines maximum
            doc.text(line, x + width/2, startY + (index * lineHeight), { align: 'center' });
        }
    });
    
    // Accent line
    doc.setFillColor(...color);
    doc.rect(x, y, 3, height, 'F');
}

function drawModernSectionHeader(doc, x, y, title) {
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(22, 72, 99);
    doc.text(title, x, y);
    
    // Underline
    doc.setDrawColor(66, 125, 157);
    doc.setLineWidth(0.5);
    doc.line(x, y + 2, x + 80, y + 2);
}

function drawModernHorizontalChart(doc, x, y, width, height, ratingCounts, colors) {
    const ratings = ['excellent', 'very good', 'good', 'satisfactory', 'poor'];
    const total = Object.values(ratingCounts).reduce((sum, count) => sum + count, 0);
    if (total === 0) return;
    
    const barHeight = 8;
    let currentY = y;
    
    ratings.forEach(ratingKey => {
        const count = ratingCounts[ratingKey] || 0;
        const percentage = (count / total) * 100;
        const barWidth = (percentage / 100) * (width - 100);
        
        // Label
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(44, 62, 80);
        doc.text(ratingKey.charAt(0).toUpperCase() + ratingKey.slice(1), x, currentY + 6);
        
        // Bar background
        doc.setFillColor(236, 240, 241);
        doc.roundedRect(x + 60, currentY, width - 100, barHeight, 2, 2, 'F');
        
        // Bar fill
        if (barWidth > 0) {
            doc.setFillColor(...colors[ratingKey]);
            doc.roundedRect(x + 60, currentY, barWidth, barHeight, 2, 2, 'F');
        }
        
        // Value
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...colors[ratingKey]);
        doc.text(`${count} (${percentage.toFixed(1)}%)`, x + width - 35, currentY + 6);
        
        currentY += barHeight + 4;
    });
}

function drawModernQuestionDetail(doc, x, y, width, height, questionData, index, colors) {
    // Container
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x, y, width, height, 2, 2, 'F'); /* Reduced border radius */
    doc.setDrawColor(220, 220, 220);
    doc.roundedRect(x, y, width, height, 2, 2, 'S');
    
    // Question Title and Text at the top
    doc.setFontSize(8); /* Reduced font size */
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(22, 72, 99);
    doc.text(`Q${index}:`, x + 6, y + 8); /* Reduced positioning */
    
    // Question Text - smaller and better wrapped
    doc.setFontSize(6); /* Further reduced font size */
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(44, 62, 80);
    const questionLines = doc.splitTextToSize(questionData.question, width - 12); /* Reduced width */
    
    // Only show first 1 line to save more space
    const maxLines = 1; /* Reduced from 2 */
    questionLines.slice(0, maxLines).forEach((line, lineIndex) => {
        doc.text(line, x + 6, y + 13 + (lineIndex * 2)); /* Reduced positioning and spacing */
    });
    
    // Bar graph in the middle
    const chartY = y + 18; /* Reduced position */
    const ratings = ['excellent', 'very good', 'good', 'satisfactory', 'poor'];
    const total = questionData.total;
    
    if (total === 0) {
        doc.setFontSize(5); /* Reduced font size */
        doc.setTextColor(150, 150, 150);
        doc.text('No responses recorded', x + 6, chartY + 6); /* Adjusted positioning */
        return;
    }
    
    const barHeight = 2; /* Further reduced bar height */
    let currentY = chartY;
    
    ratings.forEach(ratingKey => {
        const count = questionData[ratingKey] || 0;
        const percentage = (count / total) * 100;
        const barWidth = (percentage / 100) * (width - 20); /* Reduced chart width for compactness */
        
        // Bar background
        doc.setFillColor(236, 240, 241);
        doc.rect(x + 6, currentY, width - 12, barHeight, 'F'); /* Reduced margins */
        
        // Bar fill
        if (barWidth > 0) {
            doc.setFillColor(...colors[ratingKey]);
            doc.rect(x + 6, currentY, barWidth, barHeight, 'F');
        }
        
        currentY += barHeight + 0.5; /* Reduced spacing */
    });
    
    // Response counts at the bottom
    const responseY = y + height - 8; /* Reduced position */
    doc.setFontSize(4); /* Further reduced font size */
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(44, 62, 80);
    
    // Display ratings and counts in a compact format
    let responseText = '';
    ratings.forEach((ratingKey, idx) => {
        const count = questionData[ratingKey] || 0;
        if (idx > 0) responseText += ' | ';
        responseText += `${ratingKey.charAt(0).toUpperCase()}:${count}`;
    });
    
    // Split into two lines if too long
    const responseLines = doc.splitTextToSize(responseText, width - 12); /* Reduced width */
    responseLines.slice(0, 1).forEach((line, lineIndex) => { /* Show only 1 line */
        doc.text(line, x + 6, responseY + (lineIndex * 2)); /* Reduced positioning */
    });
    
    // Average score at the very bottom
    const avgScore = ((questionData.excellent * 5 + questionData['very good'] * 4 + questionData.good * 3 + questionData.satisfactory * 2 + questionData.poor * 1) / total).toFixed(1);
    doc.setFontSize(5); /* Reduced font size */
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(127, 140, 141);
    doc.text(`Avg: ${avgScore}/5.0`, x + 6, y + height - 2); /* Adjusted positioning */
}

// New function to draw questions in 2x2 grid layout
function drawQuestionGrid(doc, x, y, contentWidth, questions, startIndex, colors, bgColor, textColor, margin, pageWidth, pageHeight) {
    const cardWidth = (contentWidth - 8) / 2; /* Further reduced spacing */
    const cardHeight = 50; /* Further reduced height */
    const horizontalSpacing = 8; /* Further reduced spacing */
    const verticalSpacing = 6; /* Further reduced spacing */
    
    let currentY = y;
    
    // Draw questions in pairs (2 per row)
    for (let i = startIndex; i < questions.length; i += 2) {
        // Check if we need a new page
        if (currentY + cardHeight + verticalSpacing > 250) {
            doc.addPage();
            doc.setFillColor(...bgColor);
            doc.rect(0, 0, pageWidth, pageHeight, 'F');
            doc.setTextColor(...textColor);
            currentY = 30;
        }
        
        // Draw first card (left)
        const leftQuestion = questions[i];
        drawModernQuestionDetail(doc, x, currentY, cardWidth, cardHeight, leftQuestion, i + 1, colors);
        
        // Draw second card (right) if it exists
        if (i + 1 < questions.length) {
            const rightQuestion = questions[i + 1];
            drawModernQuestionDetail(doc, x + cardWidth + horizontalSpacing, currentY, cardWidth, cardHeight, rightQuestion, i + 2, colors);
        }
        
        currentY += cardHeight + verticalSpacing;
    }
    
    return currentY;
}

function drawModernFooter(doc, pageWidth, pageHeight, textColor) {
    const footerY = pageHeight - 10;
    doc.setFontSize(8);
    doc.setTextColor(...textColor);
    doc.text('ILP Feedback Analytics System', pageWidth/2, footerY, { align: 'center' });
}




// We will add the logic for signup, login, logout, saving questions, 
// file parsing, AI integration, and PDF generation in this file.

// New HTML to PDF generation function
async function generateModernHTML2PDF(trainerData) {
    console.log('Generating PDF using HTML/CSS approach:', trainerData);
    
    try {
        // Create the HTML content
        const htmlContent = generatePDFHTML(trainerData);
        
        // Insert into the hidden container
        const pdfTemplate = document.getElementById('pdf-template');
        pdfTemplate.innerHTML = htmlContent;
        pdfTemplate.style.display = 'block'; // Temporarily show for rendering
        
        // Show the jsPDF test button now that content is available
        
        // Show preview and download options to user
        const userChoice = confirm(
            'PDF has been generated!\n\n' +
            'Click "OK" to preview the PDF in a new window\n' +
            'Click "Cancel" to download directly'
        );
        
        if (userChoice) {
            // User wants to preview first
            showPDFPreview(trainerData, htmlContent);
        } else {
            // User wants to download directly
            await downloadPDF(trainerData, pdfTemplate);
        }
        
        // Hide the template again
        pdfTemplate.style.display = 'none';
        
    } catch (error) {
        console.error('Error generating HTML to PDF:', error);
        alert('Error generating PDF. Please check the console for details.');
    }
}

// Function to show PDF preview in new window
function showPDFPreview(trainerData, htmlContent) {
    // Create new window for preview
    const previewWindow = window.open('', '_blank', 'width=900,height=700,scrollbars=yes,resizable=yes');
    
    if (!previewWindow) {
        alert('Popup blocked! Please allow popups for this site and try again.');
        return;
    }
    
    // Write the preview content to the new window
    previewWindow.document.write(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>PDF Preview - ${trainerData.trainerName}</title>
            <!-- html2pdf library -->
            <script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>
            <!-- jsPDF library -->
            <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
            <!-- html2canvas library -->
            <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>
            <style>
                body {
                    margin: 0;
                    padding: 20px;
                    font-family: Arial, sans-serif;
                    background: #f5f5f5;
                }
                .preview-header {
                    background: #164763;
                    color: white;
                    padding: 15px;
                    border-radius: 8px;
                    margin-bottom: 20px;
                    text-align: center;
                }
                .preview-actions {
                    position: fixed;
                    top: 20px;
                    right: 20px;
                    z-index: 1000;
                    display: flex;
                    flex-direction: column;
                    gap: 10px;
                }
                .preview-actions button {
                    padding: 10px 20px;
                    border: none;
                    border-radius: 5px;
                    cursor: pointer;
                    font-weight: bold;
                    transition: all 0.3s ease;
                }
                .generate-pdf-btn {
                    background: #3498db;
                    color: white;
                }
                .download-btn {
                    background: #2ecc71;
                    color: white;
                }
                .close-btn {
                    background: #e74c3c;
                    color: white;
                }
                .preview-actions button:hover {
                    opacity: 0.8;
                    transform: translateY(-2px);
                }
                .preview-actions button:disabled {
                    opacity: 0.5;
                    cursor: not-allowed;
                    transform: none;
                }
                .pdf-container {
                    background: white;
                    border-radius: 8px;
                    box-shadow: 0 4px 8px rgba(0,0,0,0.1);
                    margin: 0 auto;
                    width: 210mm; /* A4 width */
                    min-height: 297mm; /* A4 height */
                    box-sizing: border-box;
                    padding: 8mm 6mm; /* Reduced padding for more space */
                }
                
                .page-break {
                    page-break-before: always;
                }
                
                /* Status indicator */
                .status-indicator {
                    position: fixed;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    background: rgba(0,0,0,0.8);
                    color: white;
                    padding: 20px;
                    border-radius: 8px;
                    display: none;
                    z-index: 2000;
                }
                
                /* Copy all the PDF styles */
                ${getPDFStyles()}
                
                /* Print styles for PDF generation */
                @media print {
                    .preview-header, .preview-actions, .status-indicator {
                        display: none !important;
                    }
                    body {
                        background: white;
                        padding: 0;
                        margin: 0;
                    }
                    .pdf-container {
                        box-shadow: none;
                        border-radius: 0;
                        width: 100%;
                        padding: 6mm; /* Reduced padding */
                        margin: 0;
                        min-height: 100vh;
                    }
                    .page-break {
                        page-break-before: always;
                    }
                    .question-card {
                        page-break-inside: avoid;
                        break-inside: avoid;
                    }
                    .summary-content {
                        page-break-inside: avoid;
                        break-inside: avoid;
                    }
                }
            </style>
        </head>
        <body>
            <div class="preview-header">
                <h2>�️ Canvas PDF Preview - ${trainerData.trainerName}</h2>
                <p>Content is rendered to canvas for pixel-perfect PDF generation</p>
            </div>
            
            <div class="preview-actions">
                <button id="generate-pdf-btn" class="generate-pdf-btn" onclick="generatePDFFromPreview()">📄 Generate PDF (html2pdf)</button>
                <button id="generate-jspdf-btn" class="generate-pdf-btn" onclick="generatePDFWithJSPDF()" style="background: #9b59b6; margin-left: 10px;">📄 Generate PDF (jsPDF)</button>
                <button class="close-btn" onclick="window.close()">❌ Close Preview</button>
            </div>
            
            <div class="status-indicator" id="status-indicator">
                <div>📄 Generating PDF...</div>
                <div style="font-size: 12px; margin-top: 5px;">Please wait while we create your PDF</div>
            </div>
            
            <!-- PDF Content -->
            ${htmlContent}
            
            <script>
                const trainerData = ${JSON.stringify(trainerData)};
                
                async function generatePDFFromPreview() {
                    const generateBtn = document.getElementById('generate-pdf-btn');
                    const statusIndicator = document.getElementById('status-indicator');
                    
                    generateBtn.disabled = true;
                    generateBtn.textContent = 'Generating...';
                    statusIndicator.style.display = 'block';
                    
                    try {
                        console.log('Starting HTML to PDF generation...');
                        
                        // Get the PDF content element
                        const element = document.getElementById('pdf-content-for-preview');
                        
                        if (!element) {
                            throw new Error('PDF content element not found');
                        }
                        
                        // Configure html2pdf options
                        const opt = {
                            margin: [5, 5, 5, 5], /* Further reduced margins */
                            filename: 'Trainer_Report_' + trainerData.trainerName.replace(/\\s+/g, '_') + '_' + new Date().toISOString().slice(0,10) + '.pdf',
                            image: { type: 'jpeg', quality: 0.95 },
                            html2canvas: { 
                                scale: 2.5, // Increased scale for better quality
                                useCORS: true,
                                letterRendering: true,
                                allowTaint: false,
                                backgroundColor: '#ffffff',
                                logging: false
                            },
                            jsPDF: { 
                                unit: 'mm', 
                                format: 'a4', 
                                orientation: 'portrait',
                                compress: true,
                                precision: 2
                            },
                            pagebreak: { 
                                mode: ['avoid-all', 'css', 'legacy'],
                                before: '.page-break',
                                avoid: ['.question-card', '.summary-content']
                            }
                        };
                        
                        // Generate and download PDF
                        await html2pdf().set(opt).from(element).save();
                        
                        statusIndicator.style.display = 'none';
                        generateBtn.textContent = '✅ PDF Generated';
                        generateBtn.style.background = '#27ae60';
                        
                        console.log('PDF generated and downloaded successfully');
                        
                        setTimeout(() => {
                            generateBtn.textContent = '📄 Generate PDF';
                            generateBtn.style.background = '#3498db';
                            generateBtn.disabled = false;
                        }, 3000);
                        
                    } catch (error) {
                        console.error('Error generating PDF:', error);
                        statusIndicator.style.display = 'none';
                        generateBtn.disabled = false;
                        generateBtn.textContent = '❌ Generation Failed';
                        generateBtn.style.background = '#e74c3c';
                        alert('Error generating PDF: ' + error.message);
                        
                        setTimeout(() => {
                            generateBtn.textContent = '📄 Generate PDF';
                            generateBtn.style.background = '#3498db';
                        }, 3000);
                    }
                }
                
                // New function to convert pdf-content-for-preview div to PDF using jsPDF
                async function generatePDFWithJSPDF() {
                    const generateBtn = document.getElementById('generate-pdf-btn');
                    const statusIndicator = document.getElementById('status-indicator');
                    
                    generateBtn.disabled = true;
                    generateBtn.textContent = 'Generating with jsPDF...';
                    statusIndicator.style.display = 'block';
                    
                    try {
                        console.log('Starting jsPDF conversion...');
                        
                        // Get the PDF content element
                        const element = document.getElementById('pdf-content-for-preview');
                        
                        if (!element) {
                            throw new Error('PDF content element not found');
                        }
                        
                        // Create new jsPDF instance
                        const { jsPDF } = window.jspdf;
                        const doc = new jsPDF('p', 'mm', 'a4');
                        
                        // Convert HTML to canvas using html2canvas (required for jsPDF)
                        const canvas = await html2canvas(element, {
                            scale: 2,
                            useCORS: true,
                            letterRendering: true,
                            allowTaint: false,
                            backgroundColor: '#ffffff',
                            logging: false,
                            width: element.scrollWidth,
                            height: element.scrollHeight
                        });
                        
                        // Calculate dimensions
                        const imgWidth = 190; // A4 width minus margins (210 - 20)
                        const pageHeight = 277; // A4 height minus margins (297 - 20)
                        const imgHeight = (canvas.height * imgWidth) / canvas.width;
                        let heightLeft = imgHeight;
                        let position = 10; // Top margin
                        
                        // Convert canvas to image data
                        const imgData = canvas.toDataURL('image/jpeg', 0.95);
                        
                        // Add first page
                        doc.addImage(imgData, 'JPEG', 10, position, imgWidth, imgHeight);
                        heightLeft -= pageHeight;
                        
                        // Add additional pages if content is longer
                        while (heightLeft > 0) {
                            position = heightLeft - imgHeight + 10; // Adjust position for next page
                            doc.addPage();
                            doc.addImage(imgData, 'JPEG', 10, position, imgWidth, imgHeight);
                            heightLeft -= pageHeight;
                        }
                        
                        // Generate filename
                        const filename = 'Trainer_Report_' + trainerData.trainerName.replace(/\\s+/g, '_') + '_' + new Date().toISOString().slice(0,10) + '.pdf';
                        
                        // Save the PDF
                        doc.save(filename);
                        
                        statusIndicator.style.display = 'none';
                        generateBtn.textContent = '✅ PDF Generated (jsPDF)';
                        generateBtn.style.background = '#27ae60';
                        
                        console.log('PDF generated and downloaded successfully with jsPDF');
                        
                        setTimeout(() => {
                            generateBtn.textContent = '📄 Generate PDF';
                            generateBtn.style.background = '#3498db';
                            generateBtn.disabled = false;
                        }, 3000);
                        
                    } catch (error) {
                        console.error('Error generating PDF with jsPDF:', error);
                        statusIndicator.style.display = 'none';
                        generateBtn.disabled = false;
                        generateBtn.textContent = '❌ jsPDF Failed';
                        generateBtn.style.background = '#e74c3c';
                        alert('Error generating PDF with jsPDF: ' + error.message);
                        
                        setTimeout(() => {
                            generateBtn.textContent = '📄 Generate PDF';
                            generateBtn.style.background = '#3498db';
                        }, 3000);
                    }
                }
                
                // Auto-focus on the window
                window.focus();
            </script>
        </body>
        </html>
    `);
    
    previewWindow.document.close();
}

// Function to download PDF (separated for reuse)
async function downloadPDF(trainerData, element) {
    const opt = {
        margin: [5, 5, 5, 5], /* Further reduced margins for consistency */
        filename: `Trainer_Report_${trainerData.trainerName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0,10)}.pdf`,
        image: { type: 'jpeg', quality: 0.95 },
        html2canvas: { 
            scale: 2.5,
            useCORS: true,
            letterRendering: true,
            allowTaint: false,
            backgroundColor: '#ffffff',
            logging: false
        },
        jsPDF: { 
            unit: 'mm', 
            format: 'a4', 
            orientation: 'portrait',
            compress: true,
            precision: 2
        },
        pagebreak: { 
            mode: ['avoid-all', 'css', 'legacy'],
            before: '.page-break',
            avoid: ['.question-card', '.summary-content']
        }
    };
    
    await html2pdf().set(opt).from(element).save();
    console.log('PDF downloaded successfully');
    alert('PDF downloaded successfully!');
}

// Function to get PDF styles for preview window
function getPDFStyles() {
    return `
        .pdf-header {
            background: linear-gradient(135deg, #164763 0%, #427d9d 100%);
            color: white;
            padding: 10px 15px; /* Reduced padding */
            text-align: center;
            margin: -8mm -6mm 15px -6mm; /* Match reduced container padding */
            border-radius: 0;
        }
        .pdf-header h1 {
            margin: 0;
            font-size: 18px; /* Reduced from 22px */
            font-weight: bold;
            line-height: 1.1;
        }
        .pdf-header .subtitle {
            margin: 3px 0 0 0;
            font-size: 9px; /* Reduced from 11px */
            opacity: 0.9;
            line-height: 1.1;
        }
        .pdf-content {
            padding: 0 15px 15px 15px; /* Reduced padding */
        }
        .metrics-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 8px; /* Reduced gap */
            margin-bottom: 18px; /* Reduced margin */
            align-items: stretch; /* Ensure all cards have same height */
        }
        .metric-card {
            background: white;
            border: 1px solid #e0e0e0;
            border-radius: 4px; /* Reduced border radius */
            padding: 8px 6px; /* Reduced padding */
            text-align: center;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
            border-left: 3px solid #427d9d; /* Reduced border width */
            display: flex;
            flex-direction: column;
            justify-content: center;
            min-height: 45px; /* Reduced height */
        }
        .metric-card .label {
            font-size: 7px; /* Reduced font size */
            color: #7f8c8d;
            font-weight: bold;
            margin-bottom: 3px; /* Reduced margin */
            text-transform: uppercase;
            line-height: 1.1;
        }
        .metric-card .value {
            font-size: 13px; /* Reduced font size */
            font-weight: bold;
            color: #2c3e50;
            line-height: 1.1;
            word-wrap: break-word;
        }
        .section-header {
            font-size: 14px; /* Reduced from 18px */
            font-weight: bold;
            color: #164763;
            margin: 15px 0 10px 0; /* Reduced margins */
            border-bottom: 1px solid #427d9d; /* Thinner border */
            padding-bottom: 3px; /* Reduced padding */
        }
        .questions-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 10px; /* Reduced gap */
            margin-bottom: 18px; /* Reduced margin */
            align-items: stretch; /* Ensure all cards have same height */
        }
        .question-card {
            background: white;
            border: 1px solid #e0e0e0;
            border-radius: 4px; /* Reduced border radius */
            padding: 8px; /* Reduced padding */
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
            display: flex;
            flex-direction: column;
            min-height: 140px; /* Reduced height */
        }
        .question-card .question-header {
            font-size: 9px; /* Reduced font size */
            font-weight: bold;
            color: #164763;
            margin-bottom: 4px; /* Reduced margin */
            flex-shrink: 0; /* Prevent shrinking */
        }
        .question-card .question-text {
            font-size: 7px; /* Reduced font size */
            color: #2c3e50;
            margin-bottom: 8px; /* Reduced margin */
            line-height: 1.2;
            min-height: 20px; /* Reduced height */
            flex-shrink: 0; /* Prevent shrinking */
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .chart-container {
            height: 75px; /* Reduced height */
            margin-bottom: 6px; /* Reduced margin */
            position: relative;
            flex-grow: 1; /* Take remaining space */
        }
        .response-summary {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 6px; /* Reduced font size */
            color: #7f8c8d;
            border-top: 1px solid #f0f0f0;
            padding-top: 4px; /* Reduced padding */
            margin-top: auto; /* Push to bottom of flex container */
            flex-shrink: 0; /* Prevent shrinking */
        }
        .response-counts {
            display: flex;
            gap: 3px; /* Reduced gap */
            flex-wrap: wrap;
        }
        .response-counts span {
            background: #f8f9fa;
            padding: 1px 3px; /* Reduced padding */
            border-radius: 2px; /* Reduced border radius */
            border: 1px solid #e9ecef;
            font-size: 6px; /* Reduced font size */
        }
        .avg-score {
            font-weight: bold;
            color: #164763;
            font-size: 6px; /* Reduced font size */
            white-space: nowrap;
        }
        .summary-section {
            margin-top: 15px; /* Reduced margin */
            page-break-inside: avoid;
        }
        .summary-content {
            background: #f8f9fa;
            border: 1px solid #e9ecef;
            border-radius: 4px; /* Reduced border radius */
            padding: 8px; /* Reduced padding */
            margin-bottom: 10px; /* Reduced margin */
            border-left: 3px solid #164763; /* Reduced border width */
        }
        .summary-content h3 {
            color: #164763;
            font-size: 10px; /* Reduced font size */
            margin: 0 0 6px 0; /* Reduced margin */
            font-weight: bold;
            line-height: 1.1;
        }
        .summary-content ul {
            margin: 0;
            padding-left: 12px; /* Reduced padding */
            font-size: 8px; /* Reduced font size */
            line-height: 1.3;
        }
        .summary-content li {
            margin-bottom: 3px; /* Reduced margin */
            color: #2c3e50;
        }
    `;
}

// Function to generate HTML content for PDF
function generatePDFHTML(trainerData) {
    return `
        <div id="pdf-content-for-preview" class="pdf-container">
            <div class="pdf-header">
                <h1>Trainer Performance Report</h1>
                <div class="subtitle">ILP Feedback Analysis: ${trainerData.ilpBatch}</div>
            </div>
            
            <div class="pdf-content">
                <!-- Metrics Cards -->
                <div class="metrics-grid">
                    <div class="metric-card">
                        <div class="label">Trainer</div>
                        <div class="value">${trainerData.trainerName}</div>
                    </div>
                    <div class="metric-card">
                        <div class="label">Trainees</div>
                        <div class="value">${trainerData.traineeCount}</div>
                    </div>
                    <div class="metric-card">
                        <div class="label">Overall Rating</div>
                        <div class="value">${trainerData.overallScore}/5.0</div>
                    </div>
                    <div class="metric-card">
                        <div class="label">Responses</div>
                        <div class="value">${trainerData.totalEntries}</div>
                    </div>
                </div>
                
                <!-- Question Analysis -->
                <div class="section-header">Detailed Question Analysis</div>
                <div class="questions-grid">
                    ${generateQuestionCards(trainerData.questionBreakdown)}
                </div>
                
                <!-- AI Summary Section -->
                <div class="page-break"></div>
                ${generateAISummaryHTML(trainerData.geminiSummary)}
            </div>
        </div>
    `;
}

// Function to generate question cards HTML
function generateQuestionCards(questions) {
    return questions.map((question, index) => {
        const total = question.total;
        const avgScore = total > 0 ? 
            ((question.excellent * 5 + question['very good'] * 4 + question.good * 3 + question.satisfactory * 2 + question.poor * 1) / total).toFixed(1) : 
            0;
        
        return `
            <div class="question-card">
                <div class="question-header">Question ${index + 1}</div>
                <div class="question-text">${question.question}</div>
                <div class="chart-container">
                    ${generateHorizontalChart(question)}
                </div>
                <div class="response-summary">
                    <div class="response-counts">
                        <span>E: ${question.excellent || 0}</span>
                        <span>VG: ${question['very good'] || 0}</span>
                        <span>G: ${question.good || 0}</span>
                        <span>S: ${question.satisfactory || 0}</span>
                        <span>P: ${question.poor || 0}</span>
                    </div>
                    <div class="avg-score">Avg: ${avgScore}/5.0</div>
                </div>
            </div>
        `;
    }).join('');
}

// Function to generate horizontal chart HTML
function generateHorizontalChart(questionData) {
    const ratings = ['excellent', 'very good', 'good', 'satisfactory', 'poor'];
    const colors = {
        'excellent': '#2ecc71',
        'very good': '#3498db', 
        'good': '#f1c40f',
        'satisfactory': '#e67e22',
        'poor': '#e74c3c'
    };
    
    const total = questionData.total;
    if (total === 0) {
        return '<div style="text-align: center; color: #999; padding: 40px;">No responses recorded</div>';
    }
    
    return `
        <div style="padding: 6px;"> <!-- Reduced padding -->
            ${ratings.map(rating => {
                const count = questionData[rating] || 0;
                const percentage = (count / total) * 100;
                return `
                    <div style="display: flex; align-items: center; margin-bottom: 3px;"> <!-- Reduced margin -->
                        <div style="width: 60px; font-size: 6px; color: #666; text-align: left;">${rating.charAt(0).toUpperCase() + rating.slice(1)}</div> <!-- Reduced width and font -->
                        <div style="flex: 1; background: #f0f0f0; height: 8px; border-radius: 4px; margin: 0 4px; position: relative; max-width: 100px;"> <!-- Reduced height and margin -->
                            <div style="width: ${percentage}%; background: ${colors[rating]}; height: 100%; border-radius: 4px;"></div>
                        </div>
                        <div style="width: 25px; font-size: 6px; color: ${colors[rating]}; font-weight: bold; text-align: right;">${count}</div> <!-- Reduced width and font -->
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

// Function to generate AI summary HTML
function generateAISummaryHTML(geminiSummary) {
    if (!geminiSummary) {
        return '';
    }
    
    // Parse the summary
    const summaryText = geminiSummary;
    let wentWellMatch = summaryText.match(/(?:What went well|WHAT WENT WELL|POSITIVE FEEDBACK|STRENGTHS):?\s*([\s\S]*?)(?=(?:What needs improvement|WHAT NEEDS IMPROVEMENT|AREAS FOR IMPROVEMENT|IMPROVEMENT)|$)/i);
    let needsImprovementMatch = summaryText.match(/(?:What needs improvement|WHAT NEEDS IMPROVEMENT|AREAS FOR IMPROVEMENT|IMPROVEMENT):?\s*([\s\S]*?)$/i);
    
    // Fallback parsing
    if (!needsImprovementMatch && wentWellMatch) {
        const remainingText = summaryText.substring(summaryText.indexOf(wentWellMatch[0]) + wentWellMatch[0].length);
        needsImprovementMatch = [null, remainingText.trim()];
    }
    
    let summaryHTML = '<div class="section-header">AI-Generated Feedback Summary</div>';
    
    if (wentWellMatch && wentWellMatch[1]) {
        const wentWellText = wentWellMatch[1].trim();
        const wentWellPoints = wentWellText.split('\n').filter(line => line.trim()).map(line => 
            line.replace(/^[•\-\*]\s*/, '')
        );
        
        summaryHTML += `
            <div class="summary-content">
                <h3>What Went Well</h3>
                <ul>
                    ${wentWellPoints.map(point => `<li>${point}</li>`).join('')}
                </ul>
            </div>
        `;
    }
    
    if (needsImprovementMatch && needsImprovementMatch[1]) {
        const needsImprovementText = needsImprovementMatch[1].trim();
        const improvementPoints = needsImprovementText.split('\n').filter(line => line.trim()).map(line => 
            line.replace(/^[•\-\*]\s*/, '')
        );
        
        summaryHTML += `
            <div class="summary-content">
                <h3>What Needs Improvement</h3>
                <ul>
                    ${improvementPoints.map(point => `<li>${point}</li>`).join('')}
                </ul>
            </div>
        `;
    }
    
    return summaryHTML;
}

// Standalone function to convert pdf-content-for-preview div to PDF using jsPDF
// Usage: convertDivToPDFWithJSPDF('your-div-id', 'filename.pdf')
// Requirements: jsPDF and html2canvas libraries must be loaded
async function convertDivToPDFWithJSPDF(elementId = 'pdf-content-for-preview', filename = null) {
    try {
        console.log('Starting jsPDF conversion of element:', elementId);
        
        // Get the element to convert
        const element = document.getElementById(elementId);
        
        if (!element) {
            throw new Error(`Element with ID '${elementId}' not found`);
        }
        
        // Check if jsPDF is available
        if (typeof window.jspdf === 'undefined') {
            throw new Error('jsPDF library not loaded. Please include jsPDF in your HTML.');
        }
        
        // Check if html2canvas is available
        if (typeof html2canvas === 'undefined') {
            throw new Error('html2canvas library not loaded. Please include html2canvas in your HTML.');
        }
        
        // Create new jsPDF instance
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
        
        // Convert HTML to canvas using html2canvas
        const canvas = await html2canvas(element, {
            scale: 2,
            useCORS: true,
            letterRendering: true,
            allowTaint: false,
            backgroundColor: '#ffffff',
            logging: false,
            width: element.scrollWidth,
            height: element.scrollHeight
        });
        
        // Calculate dimensions
        const imgWidth = 190; // A4 width minus margins (210 - 20)
        const pageHeight = 277; // A4 height minus margins (297 - 20)
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        let heightLeft = imgHeight;
        let position = 10; // Top margin
        
        // Convert canvas to image data
        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        
        // Add first page
        doc.addImage(imgData, 'JPEG', 10, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
        
        // Add additional pages if content is longer
        while (heightLeft > 0) {
            position = heightLeft - imgHeight + 10; // Adjust position for next page
            doc.addPage();
            doc.addImage(imgData, 'JPEG', 10, position, imgWidth, imgHeight);
            heightLeft -= pageHeight;
        }
        
        // Generate filename if not provided
        if (!filename) {
            const timestamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-');
            filename = `PDF_Export_${timestamp}.pdf`;
        }
        
        // Save the PDF
        doc.save(filename);
        
        console.log('PDF generated and downloaded successfully with jsPDF');
        return { success: true, filename };
        
    } catch (error) {
        console.error('Error converting div to PDF with jsPDF:', error);
        throw error;
    }
}

// Helper function to convert div to PDF with trainer data context
// Example usage: convertTrainerReportToPDF(trainerDataObject)
async function convertTrainerReportToPDF(trainerData) {
    try {
        const filename = `Trainer_Report_${trainerData.trainerName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0,10)}.pdf`;
        return await convertDivToPDFWithJSPDF('pdf-content-for-preview', filename);
    } catch (error) {
        console.error('Error converting trainer report to PDF:', error);
        throw error;
    }
}

console.log("App script loaded successfully.");

console.log("App loaded. Firebase not configured yet.");