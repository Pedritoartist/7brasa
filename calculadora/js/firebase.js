// ===== Liga o Firebase UMA vez e compartilha com todas as telas =====
// Cada tela (entrar, preços, orçamento...) faz "import { db } from './firebase.js'"
// e todas usam a mesma conexão.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = 'pt-BR';                       // janela do Google em português
export const db = getFirestore(app);
