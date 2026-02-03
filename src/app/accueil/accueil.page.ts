import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent, IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle, IonCardContent, IonItem, IonLabel, IonBadge, IonIcon, IonList, IonSpinner, IonChip, IonButton } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { 
  carOutline, 
  alertCircleOutline, 
  checkmarkCircleOutline,
  timeOutline,
  calendarOutline,
  warningOutline,
  informationCircleOutline
} from 'ionicons/icons';
import { Auth } from '@angular/fire/auth';
import { 
  Firestore, 
  collection, 
  query, 
  where, 
  orderBy,
  onSnapshot,
  Timestamp 
} from '@angular/fire/firestore';
import { Router } from '@angular/router';

@Component({
  selector: 'app-accueil',
  templateUrl: './accueil.page.html',
  styleUrls: ['./accueil.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardSubtitle,
    IonCardContent,
    IonItem,
    IonLabel,
    IonBadge,
    IonIcon,
    IonList,
    IonSpinner,
    IonChip,
    IonButton
  ]
})
export class AccueilPage implements OnInit, OnDestroy {
  userId: string = '';
  isLoading = true;
  
  // Données
  pannesRecent: any[] = [];
  pannesFiltrees: any[] = []; // Nouveau tableau pour les pannes filtrées
  voitures: any[] = [];
  
  private subscriptions: any[] = [];

  constructor(
    private auth: Auth,
    private firestore: Firestore,
    private router: Router
  ) {
    addIcons({ 
      carOutline, 
      alertCircleOutline, 
      checkmarkCircleOutline,
      timeOutline,
      calendarOutline,
      warningOutline,
      informationCircleOutline
    });
  }

  ngOnInit() {
    this.initializeUser();
  }

  ngOnDestroy() {
    // Nettoyer toutes les souscriptions
    this.subscriptions.forEach(unsubscribe => unsubscribe());
    this.subscriptions = [];
  }

  initializeUser() {
    const user = this.auth.currentUser;
    if (user) {
      this.userId = user.uid;
      this.loadData();
    } else {
      this.isLoading = false;
    }
  }

  async loadData() {
    this.isLoading = true;
    
    try {
      // Charger les voitures de l'utilisateur
      await this.loadVoitures();
      
      // Charger les pannes
      this.loadPannes();
      
    } catch (error) {
      console.error('Erreur chargement données:', error);
      this.isLoading = false;
    }
  }

  async loadVoitures() {
    return new Promise<void>((resolve) => {
      const voituresRef = collection(this.firestore, 'voitures');
      const q = query(voituresRef, where('idUtilisateur', '==', this.userId));
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        this.voitures = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        resolve();
      }, (error) => {
        console.error('Erreur chargement voitures:', error);
        resolve();
      });
      
      this.subscriptions.push(unsubscribe);
    });
  }

  loadPannes() {
    if (!this.userId || this.voitures.length === 0) {
      this.isLoading = false;
      this.pannesFiltrees = [];
      return;
    }

    const voitureIds = this.voitures.map(v => v.id);
    
    // Charger les pannes des voitures de l'utilisateur
    const pannesRef = collection(this.firestore, 'pannes');
    const q = query(
      pannesRef, 
      where('idVoiture', 'in', voitureIds),
      orderBy('dateHeure', 'desc')
    );
    
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const pannes = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      // Pour chaque panne, charger les détails et statut
      await this.loadPannesDetails(pannes);
      
      // Filtrer les pannes après le chargement des détails
      this.filterPannes();
      
      this.isLoading = false;
    }, (error) => {
      console.error('Erreur chargement pannes:', error);
      this.isLoading = false;
    });
    
    this.subscriptions.push(unsubscribe);
  }

  // NOUVELLE MÉTHODE : Filtrer les pannes par statut
  filterPannes() {
    this.pannesFiltrees = this.pannesRecent.filter(panne => {
      const statutId = panne.statut?.statutInfo?.id;
      // Garder seulement les pannes avec statut 1 ou 2
      return statutId === '1' || statutId === '2';
    });
  }

  async loadPannesDetails(pannes: any[]) {
    this.pannesRecent = [];
    
    for (const panne of pannes) {
      try {
        // Charger les détails de la panne
        const panneDetails = await this.getPanneDetails(panne.id);
        
        // Charger le statut actuel
        const currentStatut = await this.getCurrentStatut(panne.id);
        
        // Vérifier si le statut existe
        if (!currentStatut) {
          console.log(`Panne ${panne.id} n'a pas de statut`);
          continue;
        }
        
        // Trouver la voiture associée
        const voiture = this.voitures.find(v => v.id === panne.idVoiture);
        
        const panneComplete = {
          ...panne,
          voiture,
          details: panneDetails,
          statut: currentStatut,
          totalPrix: this.calculatePannePrix(panneDetails),
          totalDuree: this.calculatePanneDuree(panneDetails)
        };
        
        this.pannesRecent.push(panneComplete);
        
      } catch (error) {
        console.error('Erreur détails panne:', error);
      }
    }
  }

  async getPanneDetails(panneId: string): Promise<any[]> {
    const detailsRef = collection(this.firestore, 'panneDetails');
    const q = query(detailsRef, where('idPanne', '==', panneId));
    
    return new Promise((resolve) => {
      const unsubscribe = onSnapshot(q, async (snapshot) => {
        const details = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        
        // Charger les types de panne pour chaque détail
        const detailsWithTypes = await Promise.all(
          details.map(async (detail: any) => {
            const type = await this.getPanneType(detail.idPanneType);
            return { ...detail, type };
          })
        );
        
        unsubscribe();
        resolve(detailsWithTypes);
      });
    });
  }

  async getPanneType(panneTypeId: string): Promise<any> {
    const typeRef = collection(this.firestore, 'panneTypes');
    const q = query(typeRef, where('__name__', '==', panneTypeId));
    
    return new Promise((resolve) => {
      const unsubscribe = onSnapshot(q, (snapshot) => {
        if (!snapshot.empty) {
          const type = {
            id: snapshot.docs[0].id,
            ...snapshot.docs[0].data()
          };
          unsubscribe();
          resolve(type);
        } else {
          unsubscribe();
          resolve(null);
        }
      });
    });
  }

  async getCurrentStatut(panneId: string): Promise<any> {
    const statutsRef = collection(this.firestore, 'panneStatuts');
    const q = query(
      statutsRef, 
      where('idPanne', '==', panneId),
      orderBy('dateHeure', 'desc')
    );
    
    return new Promise((resolve) => {
      const unsubscribe = onSnapshot(q, async (snapshot) => {
        if (!snapshot.empty) {
          const latestStatut = snapshot.docs[0].data();
          const statutInfo = await this.getStatutInfo(latestStatut['idStatutForPanne']);
          
          unsubscribe();
          resolve({
            ...latestStatut,
            statutInfo
          });
        } else {
          unsubscribe();
          resolve(null);
        }
      });
    });
  }

  async getStatutInfo(statutId: string): Promise<any> {
    const statutRef = collection(this.firestore, 'statutForPannes');
    const q = query(statutRef, where('__name__', '==', statutId));
    
    return new Promise((resolve) => {
      const unsubscribe = onSnapshot(q, (snapshot) => {
        if (!snapshot.empty) {
          const statut = {
            id: snapshot.docs[0].id,
            ...snapshot.docs[0].data()
          };
          unsubscribe();
          resolve(statut);
        } else {
          unsubscribe();
          resolve(null);
        }
      });
    });
  }

  calculatePannePrix(details: any[]): number {
    return details.reduce((total, detail) => {
      return total + (detail.type?.prix || 0);
    }, 0);
  }

  calculatePanneDuree(details: any[]): number {
    return details.reduce((total, detail) => {
      return total + (detail.type?.duree || 0);
    }, 0);
  }

  formatDate(timestamp: any): string {
    if (!timestamp) return '';
    
    try {
      let date: Date;
      
      if (timestamp instanceof Timestamp) {
        date = timestamp.toDate();
      } else if (timestamp?.toDate) {
        date = timestamp.toDate();
      } else {
        date = new Date(timestamp);
      }
      
      return date.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      return '';
    }
  }

  // MODIFIÉ : Ajuster les couleurs pour les statuts 1, 2, 3
  getStatutColor(statutId: string, statutName: string): string {
    // Priorité à l'ID si disponible
    if (statutId === '1') return 'danger';      // Non réparé - Rouge
    if (statutId === '2') return 'warning';     // Réparé et non payé - Orange
    if (statutId === '3') return 'success';     // Payé - Vert
    
    // Fallback au nom si l'ID n'est pas disponible
    const statutLower = statutName?.toLowerCase() || '';
    
    if (statutLower.includes('non réparé') || statutLower.includes('non repare')) return 'danger';
    if (statutLower.includes('réparé et non payé') || statutLower.includes('repare et non paye')) return 'warning';
    if (statutLower.includes('payé') || statutLower.includes('paye')) return 'success';
    
    return 'medium';
  }

  getStatutIcon(statutId: string, statutName: string): string {
    // Priorité à l'ID si disponible
    if (statutId === '1') return 'alert-circle-outline';      // Non réparé
    if (statutId === '2') return 'time-outline';              // Réparé et non payé
    if (statutId === '3') return 'checkmark-circle-outline';  // Payé
    
    // Fallback au nom si l'ID n'est pas disponible
    const statutLower = statutName?.toLowerCase() || '';
    
    if (statutLower.includes('non réparé') || statutLower.includes('non repare')) return 'alert-circle-outline';
    if (statutLower.includes('réparé et non payé') || statutLower.includes('repare et non paye')) return 'time-outline';
    if (statutLower.includes('payé') || statutLower.includes('paye')) return 'checkmark-circle-outline';
    
    return 'information-circle-outline';
  }

  navigateToProbleme() {
    this.router.navigate(['/app/probleme']);
  }

  navigateToVoiture() {
    this.router.navigate(['/app/voiture']);
  }

  // NOUVELLE MÉTHODE : Afficher un message différent si pas de pannes filtrées
  hasFilteredPannes(): boolean {
    return this.pannesFiltrees.length > 0;
  }
}