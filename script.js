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
}

// Initialize Firebase when DOM and config are ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeFirebase);
} else {
    initializeFirebase();
}

// DOM Elements - will be initialized after DOM is ready
let authContainer, signupContainer, appContainer, trainerSelection, trainerDropdown;

function initializeDOMElements() {
    authContainer = document.getElementById('auth-container');
    signupContainer = document.getElementById('signup-container');
    appContainer = document.getElementById('app-container');
    trainerSelection = document.getElementById('trainer-selection');
    trainerDropdown = document.getElementById('trainer-dropdown');
}

// Get DOM Element References
const loginButton = document.getElementById('login-button');
const signupButton = document.getElementById('signup-button');
const logoutButton = document.getElementById('logout-button');
const saveQuestionsButton = document.getElementById('save-questions');
const csvFileInput = document.getElementById('csv-file');
const generateReportButton = document.getElementById('generate-report');

const loginEmail = document.getElementById('login-email');
const loginPassword = document.getElementById('login-password');
const signupEmail = document.getElementById('signup-email');
const signupPassword = document.getElementById('signup-password');

// Question input fields
const ilpBatchInput = document.getElementById('ilp-batch');
const q1Input = document.getElementById('q1');
const q2Input = document.getElementById('q2');
const q3Input = document.getElementById('q3');
const q4Input = document.getElementById('q4');

// Wire Up the Signup Button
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

// Wire Up the Login Button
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

// Wire Up the Logout Button
logoutButton.addEventListener('click', async () => {
    try {
        await auth.signOut();
        alert('Logout successful!');
    } catch (error) {
        alert(`Logout failed: ${error.message}`);
    }
});

// Wire Up the Save Questions Button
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

// Wire Up the Excel File Input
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

// Wire Up the Generate Report Button
generateReportButton.addEventListener('click', () => {
    // Calculate scores automatically for PDF generation
    const result = calculateOverallScores();
    if (!result) {
        return; // Calculation failed
    }
    
    // TODO: Implement PDF generation with calculated scores
    console.log('Scores calculated for PDF generation:', result);
    alert('PDF generation will be implemented next. Scores have been calculated and are ready for the PDF!');
});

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
            window.sheetType = 'phase';
            window.sheetData = data;
            window.sheetHeaders = headers;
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
            window.sheetType = 'individual';
            window.sheetData = data;
            window.sheetHeaders = headers;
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
function calculatePhaseScores(selectedTrainer, headers, data) {
    console.log('Calculating phase scores for trainer:', selectedTrainer);
    
    // Rating mapping
    const ratingScores = {
        'excellent': 5,
        'very good': 4,
        'good': 3,
        'satisfactory': 2,
        'poor': 1
    };
    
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
        generatedAt: new Date().toISOString()
    };
    
    console.log('Phase feedback trainer data object:', trainerData);
    return trainerData;
}

// Function to calculate scores for individual feedback
function calculateIndividualScores(trainerName, headers, data) {
    console.log('Calculating individual scores for trainer:', trainerName);
    
    // Rating mapping
    const ratingScores = {
        'excellent': 5,
        'very good': 4,
        'good': 3,
        'satisfactory': 2,
        'poor': 1
    };
    
    // Get questions from user configuration
    const questions = [
        q1Input.value.trim() || 'Question 1',
        q2Input.value.trim() || 'Question 2', 
        q3Input.value.trim() || 'Question 3',
        q4Input.value.trim() || 'Question 4'
    ].filter(q => q && q !== 'Question 1' && q !== 'Question 2' && q !== 'Question 3' && q !== 'Question 4');
    
    // For individual feedback, we'll analyze each column as a separate question
    const questionRatings = [];
    headers.forEach((header, index) => {
        questionRatings.push({
            question: questions[index] || header || `Question ${index + 1}`,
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
    
    // Process each row and column of data
    data.forEach((row, rowIndex) => {
        headers.forEach((header, headerIndex) => {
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
        headers: headers,
        generatedAt: new Date().toISOString()
    };
    
    console.log('Individual feedback trainer data object:', trainerData);
    return trainerData;
}

// Function to calculate overall scores based on sheet type
function calculateOverallScores() {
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
        
        result = calculatePhaseScores(window.selectedTrainer, window.sheetHeaders, window.sheetData);
        
    } else if (window.sheetType === 'individual') {
        // Individual feedback calculation
        if (!window.selectedTrainer) {
            console.error('No trainer name entered for individual feedback');
            alert('Please enter a trainer name first.');
            return null;
        }
        
        result = calculateIndividualScores(window.selectedTrainer, window.sheetHeaders, window.sheetData);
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

// Function to clear all input fields
function clearQuestionInputs() {
    ilpBatchInput.value = '';
    q1Input.value = '';
    q2Input.value = '';
    q3Input.value = '';
    q4Input.value = '';
}

// We will add the logic for signup, login, logout, saving questions, 
// file parsing, AI integration, and PDF generation in this file.

console.log("App script loaded successfully.");

console.log("App loaded. Firebase not configured yet.");