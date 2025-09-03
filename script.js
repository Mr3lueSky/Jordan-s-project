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
generateReportButton.addEventListener('click', async () => {
    // Show loading state
    const originalText = generateReportButton.textContent;
    generateReportButton.textContent = 'Generating Report... Please wait';
    generateReportButton.disabled = true;
    
    try {
        // First, calculate the scores (this includes waiting for Gemini API).
        console.log('Starting calculation with Gemini API...');
        const result = await calculateOverallScores();

        // If calculation is successful, generate the PDF.
        if (result) {
            console.log('Calculation complete. Gemini summary status:', result.geminiSummary ? 'Available' : 'Not available');
            generateModernPDF(result);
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

// Function to call Gemini API for summarization
async function summarizeWithGemini(positiveComments, improvementComments) {
    const apiKey = 'AIzaSyCtDwJcsFzRpHUN4RxB5hKofmYZFxk8wYM'; // You'll need to add your API key here
    const apiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';
    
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

    const requestBody = {
        contents: [{
            parts: [{
                text: prompt
            }]
        }]
    };

    try {
        console.log('Calling Gemini API with feedback data...');
        console.log('Positive comments:', positiveComments.length, 'entries');
        console.log('Improvement comments:', improvementComments.length, 'entries');
        
        const response = await fetch(`${apiUrl}?key=${apiKey}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            console.error('API response not OK:', response.status, response.statusText);
            throw new Error(`API request failed: ${response.status}`);
        }

        const data = await response.json();
        console.log('Raw Gemini API response:', data);
        
        if (!data.candidates || !data.candidates[0] || !data.candidates[0].content || !data.candidates[0].content.parts || !data.candidates[0].content.parts[0]) {
            console.error('Invalid API response structure:', data);
            throw new Error('Invalid API response structure');
        }
        
        const summary = data.candidates[0].content.parts[0].text;
        
        console.log('Gemini API Summary generated successfully:', summary);
        return summary;
        
    } catch (error) {
        console.error('Error calling Gemini API:', error);
        return 'Unable to generate summary at this time. Please check your API key and internet connection.';
    }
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
        
        // PDF dimensions
        const pageWidth = 210;
        const pageHeight = 297;
        const margin = 15;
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
        
        // Header section - reduced height
        doc.setFillColor(...primaryColor);
        doc.rect(0, 0, pageWidth, 35, 'F');
        
        // Add a subtle pattern or gradient to header (optional)
        doc.setFillColor(255, 255, 255, 0.1);
        doc.rect(0, 0, pageWidth, 35, 'F');
        
        // Main Title
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(22);
        doc.setFont('helvetica', 'bold');
        doc.text('Trainer Performance Report', pageWidth/2, 18, { align: 'center' });
        
        // Subtitle
        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.text(`ILP Feedback Analysis: ${trainerData.ilpBatch}`, pageWidth/2, 27, { align: 'center' });
        
        // Reset text color
        doc.setTextColor(...textColor);
        
        // Key Metrics Section - adjusted position for smaller header
        let yPos = 55;
        const cardWidth = (contentWidth - 20) / 4;
        const cardHeight = 30;
        
        // Card 1: Trainer Name
        drawModernCard(doc, margin, yPos, cardWidth, cardHeight, 'TRAINER', trainerData.trainerName, accentColor);
        
        // Card 2: Trainee Count
        drawModernCard(doc, margin + cardWidth + 4, yPos, cardWidth, cardHeight, 'TRAINEES', trainerData.traineeCount.toString(), accentColor);
        
        // Card 3: Overall Rating
        drawModernCard(doc, margin + (cardWidth + 4) * 2, yPos, cardWidth, cardHeight, 'OVERALL RATING', `${trainerData.overallScore}/5.0`, accentColor);
        
        // Card 4: Total Responses
        drawModernCard(doc, margin + (cardWidth + 4) * 3, yPos, cardWidth, cardHeight, 'RESPONSES', trainerData.totalEntries.toString(), accentColor);
        
        yPos += 50;
        
        // Detailed Question Analysis on Page 1
        drawModernSectionHeader(doc, margin, yPos, 'Detailed Question Analysis');
        yPos += 15;
        
        // Display all question details on the first page
        trainerData.questionBreakdown.forEach((question, index) => {
            if (yPos > 250) { // If running out of space, add a new page
                doc.addPage();
                // Add background to new page
                doc.setFillColor(...bgColor);
                doc.rect(0, 0, pageWidth, pageHeight, 'F');
                doc.setTextColor(...textColor);
                yPos = 30;
            }
            
            drawModernQuestionDetail(doc, margin, yPos, contentWidth, 45, question, index + 1, {
                excellent: excellentColor, 'very good': veryGoodColor, good: goodColor, satisfactory: satisfactoryColor, poor: poorColor
            });
            
            yPos += 55; // Spacing between question cards
        });
        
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
    doc.roundedRect(x, y, width, height, 3, 3, 'F');
    doc.setDrawColor(220, 220, 220);
    doc.roundedRect(x, y, width, height, 3, 3, 'S');
    
    // Question Title
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(22, 72, 99);
    doc.text(`Question ${index}:`, x + 8, y + 8);
    
    // Question Text - smaller and better wrapped
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(44, 62, 80);
    const questionLines = doc.splitTextToSize(questionData.question, width - 16);
    
    // Only show first 2 lines to save space
    const maxLines = 2;
    questionLines.slice(0, maxLines).forEach((line, lineIndex) => {
        doc.text(line, x + 8, y + 14 + (lineIndex * 3));
    });
    
    // Chart - positioned closer to question text - reduced spacing
    const chartY = y + 18;
    const ratings = ['excellent', 'very good', 'good', 'satisfactory', 'poor'];
    const total = questionData.total;
    
    if (total === 0) {
        doc.setFontSize(7);
        doc.setTextColor(150, 150, 150);
        doc.text('No responses recorded', x + 8, chartY + 8);
        return;
    }
    
    const barHeight = 2.5; // Smaller bar height for compact layout
    let currentY = chartY;
    
    ratings.forEach(ratingKey => {
        const count = questionData[ratingKey] || 0;
        const percentage = (count / total) * 100;
        const barWidth = (percentage / 100) * (width - 100); // Reduced chart width
        
        doc.setFontSize(6);
        doc.setTextColor(44, 62, 80);
        doc.text(ratingKey.charAt(0).toUpperCase() + ratingKey.slice(1), x + 8, currentY + 2.5);
        
        doc.setFillColor(236, 240, 241);
        doc.rect(x + 50, currentY, width - 100, barHeight, 'F');
        
        if (barWidth > 0) {
            doc.setFillColor(...colors[ratingKey]);
            doc.rect(x + 50, currentY, barWidth, barHeight, 'F');
        }
        
        doc.setFontSize(6);
        doc.setTextColor(...colors[ratingKey]);
        doc.text(`${count}`, x + width - 40, currentY + 2.5);
        
        currentY += barHeight + 1; // Reduced spacing
    });
    
    // Stats - positioned at bottom with smaller font
    const avgScore = ((questionData.excellent * 5 + questionData['very good'] * 4 + questionData.good * 3 + questionData.satisfactory * 2 + questionData.poor * 1) / total).toFixed(2);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(127, 140, 141);
    doc.text(`Total: ${total} | Avg: ${avgScore}/5.0`, x + 8, y + height - 2);
}

function drawModernFooter(doc, pageWidth, pageHeight, textColor) {
    const footerY = pageHeight - 10;
    doc.setFontSize(8);
    doc.setTextColor(...textColor);
    doc.text('ILP Feedback Analytics System', pageWidth/2, footerY, { align: 'center' });
}




// We will add the logic for signup, login, logout, saving questions, 
// file parsing, AI integration, and PDF generation in this file.

console.log("App script loaded successfully.");

console.log("App loaded. Firebase not configured yet.");