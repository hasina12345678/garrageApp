import { Injectable } from '@angular/core';
import {
  Firestore,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  updateDoc,
  serverTimestamp,
  writeBatch
} from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';

@Injectable({
  providedIn: 'root'
})
export class FirestoreService {
  constructor(
    private firestore: Firestore,
    private auth: Auth
  ) { }

  // === Méthodes existantes ===
  async viderCollection(collectionName: string): Promise<void> {
    try {
      const ref = collection(this.firestore, collectionName);
      const querySnapshot = await getDocs(ref);
      
      const deletePromises = querySnapshot.docs.map(doc => 
        deleteDoc(doc.ref)
      );
      
      await Promise.all(deletePromises);
      console.log(`✅ Collection "${collectionName}" vidée (${querySnapshot.size} documents supprimés)`);
    } catch (error) {
      console.error(`❌ Erreur vidage collection "${collectionName}":`, error);
    }
  }

  async ajouterPanneType(data: any): Promise<any> {
    return this.ajouterDocument('panneTypes', data);
  }

  async ajouterStatutForPanne(data: { statut: string, dateHeure?: Date }): Promise<any> {
    return this.ajouterDocument('statutForPannes', {
      statut: data.statut,
      dateHeure: data.dateHeure || new Date()
    });
  }

  async ajouterStatutForPaiement(data: { statut: string, dateHeure?: Date }): Promise<any> {
    return this.ajouterDocument('statutForPaiements', {
      statut: data.statut,
      dateHeure: data.dateHeure || new Date()
    });
  }

  async ajouterDocument(collectionName: string, data: any): Promise<any> {
    try {
      const ref = collection(this.firestore, collectionName);
      return await addDoc(ref, { 
        ...data, 
        dateCreation: new Date() 
      });
    } catch (error) {
      console.error(`❌ Erreur ajout document "${collectionName}":`, error);
      throw error;
    }
  }

  // === NOUVELLES MÉTHODES POUR LA PAGE PROBLÈME ===

  // Récupérer les voitures de l'utilisateur connecté
  async getVoituresUtilisateur(): Promise<any[]> {
    const user = this.auth.currentUser;
    if (!user) return [];

    try {
      const voituresRef = collection(this.firestore, 'voitures');
      const q = query(voituresRef, where('idUtilisateur', '==', user.uid));
      const querySnapshot = await getDocs(q);
      
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      console.error('❌ Erreur récupération voitures:', error);
      throw error;
    }
  }

  // Récupérer tous les types de panne
  async getPanneTypes(): Promise<any[]> {
    try {
      const panneTypesRef = collection(this.firestore, 'panneTypes');
      const querySnapshot = await getDocs(panneTypesRef);
      
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      console.error('❌ Erreur récupération panne types:', error);
      throw error;
    }
  }

  // Récupérer le statut "en attente"
  async getStatutEnAttente(): Promise<string> {
    try {
      const statutsRef = collection(this.firestore, 'statutForPannes');
      const q = query(statutsRef, where('statut', '==', 'en attente'));
      const querySnapshot = await getDocs(q);
      
      if (!querySnapshot.empty) {
        return querySnapshot.docs[0].id;
      }
      
      // Si le statut n'existe pas, le créer
      const nouveauStatut = await this.ajouterStatutForPanne({
        statut: 'en attente',
        dateHeure: new Date()
      });
      
      return nouveauStatut.id;
    } catch (error) {
      console.error('❌ Erreur récupération statut en attente:', error);
      throw error;
    }
  }

  // Créer une panne complète
  async creerPanneComplet(data: {
    idVoiture: string;
    panneTypesIds: string[];
  }): Promise<{panneId: string}> {
    try {
      // 1. Créer la panne principale
      const panneDoc = await this.ajouterDocument('pannes', {
        idVoiture: data.idVoiture,
        dateHeure: new Date()
      });
      
      const panneId = panneDoc.id;

      // 2. Créer les détails de panne (plusieurs types)
      const batch = writeBatch(this.firestore);
      
      for (const panneTypeId of data.panneTypesIds) {
        const panneDetailsRef = collection(this.firestore, 'panneDetails');
        const panneDetailsDoc = doc(panneDetailsRef);
        
        batch.set(panneDetailsDoc, {
          idPanne: panneId,
          idPanneType: panneTypeId
        });
      }

      // 3. Ajouter le statut "en attente"
      const statutId = await this.getStatutEnAttente();
      
      const panneStatutRef = collection(this.firestore, 'panneStatuts');
      const panneStatutDoc = doc(panneStatutRef);
      
      batch.set(panneStatutDoc, {
        idPanne: panneId,
        idStatutForPanne: statutId,
        dateHeure: new Date()
      });

      // 4. Exécuter le batch
      await batch.commit();
      
      console.log('✅ Panne créée avec succès:', panneId);
      return { panneId };
      
    } catch (error) {
      console.error('❌ Erreur création panne complète:', error);
      throw error;
    }
  }

  // Vérifier si une panne existe déjà pour une voiture
  async panneExistePourVoiture(idVoiture: string): Promise<boolean> {
    try {
      const pannesRef = collection(this.firestore, 'pannes');
      const q = query(pannesRef, where('idVoiture', '==', idVoiture));
      const querySnapshot = await getDocs(q);
      
      return !querySnapshot.empty;
    } catch (error) {
      console.error('❌ Erreur vérification panne:', error);
      return false;
    }
  }
}