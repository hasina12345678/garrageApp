import { Injectable } from '@angular/core';
import { getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { initializeApp } from 'firebase/app';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private auth: any;

  constructor() {
    // Initialiser Firebase
    const app = initializeApp(environment.firebaseConfig);
    this.auth = getAuth(app);
  }

  // Méthode de connexion
	async login(email: string, password: string): Promise<boolean> {
		try {
		await signInWithEmailAndPassword(this.auth, email, password);
		console.log('Connexion réussie!');
		return true;
		} catch (error: any) {
		console.error('Erreur de connexion:', error.message);
		return false;
		}
	}

	// Méthode de déconnexion - CORRIGÉE
	async logout(): Promise<void> {
		try {
		await signOut(this.auth);
		console.log('Déconnexion réussie!');
		// this.router.navigate(['/login']);
		} catch (error: any) {
		console.error('Erreur de déconnexion:', error.message);
		}
	}

	// Optionnel: Méthode pour vérifier si l'utilisateur est connecté
	isLoggedIn(): boolean {
		return !!this.auth.currentUser;
	}

	// Optionnel: Obtenir l'utilisateur actuel
	getCurrentUser() {
		return this.auth.currentUser;
	}
  
}