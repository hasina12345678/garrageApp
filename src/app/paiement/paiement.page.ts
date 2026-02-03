import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonItem, IonLabel, IonTitle, IonToolbar } from '@ionic/angular/standalone';

@Component({
	selector: 'app-paiement',
	templateUrl: './paiement.page.html',
	styleUrls: ['./paiement.page.scss'],
	standalone: true,
	imports: [IonContent, IonHeader, IonTitle, IonToolbar, CommonModule, FormsModule, IonItem, IonLabel]
})
export class PaiementPage implements OnInit {

	constructor() { }

	ngOnInit() {
	}

}
