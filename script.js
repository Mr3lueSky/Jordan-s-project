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
let authContainer, signupContainer, appContainer;

function initializeDOMElements() {
    authContainer = document.getElementById('auth-container');
    signupContainer = document.getElementById('signup-container');
    appContainer = document.getElementById('app-container');
}

// Get DOM Element References
const loginButton = document.getElementById('login-button');
const signupButton = document.getElementById('signup-button');
const logoutButton = document.getElementById('logout-button');
const saveQuestionsButton = document.getElementById('save-questions');

const loginEmail = document.getElementById('login-email');
const loginPassword = document.getElementById('login-password');
const signupEmail = document.getElementById('signup-email');
const signupPassword = document.getElementById('signup-password');

// Question input fields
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
        alert('Please log in first to save questions.');
        return;
    }

    // Get values from question input fields
    const q1 = q1Input.value.trim();
    const q2 = q2Input.value.trim();
    const q3 = q3Input.value.trim();
    const q4 = q4Input.value.trim();

    // Validate that at least one question is entered
    if (!q1 && !q2 && !q3 && !q4) {
        alert('Please enter at least one question before saving.');
        return;
    }

    try {
        // Get current user's UID
        const userId = auth.currentUser.uid;
        
        // Create the user settings document
        const userQuestions = {
            q1: q1,
            q2: q2,
            q3: q3,
            q4: q4,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        // Save to Firestore using user's UID as document ID
        await db.collection('userSetting').doc(userId).set(userQuestions);
        
        alert('Questions saved successfully!');
    } catch (error) {
        alert(`Failed to save questions: ${error.message}`);
    }
});

// Function to load user's saved questions from Firestore
async function loadUserQuestions(userId) {
    try {
        // Get the user's document from userSetting collection
        const doc = await db.collection('userSetting').doc(userId).get();
        
        if (doc.exists) {
            // Document exists, populate the input fields
            const data = doc.data();
            
            q1Input.value = data.q1 || '';
            q2Input.value = data.q2 || '';
            q3Input.value = data.q3 || '';
            q4Input.value = data.q4 || '';
            
            console.log('User questions loaded successfully');
        } else {
            // Document doesn't exist, clear the input fields
            clearQuestionInputs();
            console.log('No saved questions found for user');
        }
    } catch (error) {
        console.error('Error loading user questions:', error);
        // Clear inputs if there's an error
        clearQuestionInputs();
    }
}

// Function to clear all question input fields
function clearQuestionInputs() {
    q1Input.value = '';
    q2Input.value = '';
    q3Input.value = '';
    q4Input.value = '';
}

// We will add the logic for signup, login, logout, saving questions, 
// file parsing, AI integration, and PDF generation in this file.

console.log("App script loaded successfully.");

console.log("App loaded. Firebase not configured yet.");