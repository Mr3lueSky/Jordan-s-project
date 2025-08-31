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
            } else {
                // User is logged out
                appContainer.classList.add('hidden');
                authContainer.classList.remove('hidden');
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

const loginEmail = document.getElementById('login-email');
const loginPassword = document.getElementById('login-password');
const signupEmail = document.getElementById('signup-email');
const signupPassword = document.getElementById('signup-password');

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

// We will add the logic for signup, login, logout, saving questions, 
// file parsing, AI integration, and PDF generation in this file.

console.log("App script loaded successfully.");

console.log("App loaded. Firebase not configured yet.");