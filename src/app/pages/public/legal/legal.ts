import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

export type LegalType = 'cgu' | 'mentions-legales' | 'confidentialite';

interface LegalSection {
  titre: string;
  paragraphes: string[];
}

interface LegalDocument {
  type: LegalType;
  titre: string;
  sections: LegalSection[];
}

/**
 * Fonctionnalité ajoutée : pages légales (CGU, mentions légales, politique
 * de confidentialité). Absentes jusqu'ici de la plateforme alors que le
 * formulaire d'inscription fait déjà cocher leur acceptation (voir
 * register.html) sans qu'aucun lien ne pointe vers un contenu réel.
 *
 * Contenu générique adapté à ce projet (traitement de CV, candidatures,
 * envoi d'emails réels) — n'a pas valeur d'avis juridique.
 */
@Component({
  selector: 'app-legal',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './legal.html',
  styleUrl: './legal.css'
})
export class Legal implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly changeDetector = inject(ChangeDetectorRef);

  private static readonly DOCUMENTS: Record<LegalType, LegalDocument> = {
    cgu: {
      type: 'cgu',
      titre: "Conditions générales d'utilisation",
      sections: [
        {
          titre: '1. Objet',
          paragraphes: [
            "Les présentes conditions générales d'utilisation (CGU) régissent l'accès et l'usage de la " +
              "plateforme de recrutement (ci-après « la Plateforme »), qui met en relation des candidats, " +
              "des recruteurs, des managers et des administrateurs autour d'offres d'emploi, de candidatures " +
              "et d'entretiens.",
            "L'inscription ou l'utilisation de la Plateforme implique l'acceptation pleine et entière des " +
              'présentes CGU.'
          ]
        },
        {
          titre: '2. Comptes utilisateurs',
          paragraphes: [
            'Chaque utilisateur est responsable de la confidentialité de ses identifiants de connexion et ' +
              "de l'exactitude des informations fournies lors de son inscription (nom, email, téléphone, CV, " +
              'expériences).',
            "L'accès à certaines fonctionnalités dépend du rôle attribué au compte (candidat, recruteur, " +
              'manager ou administrateur).'
          ]
        },
        {
          titre: '3. Contenu déposé par les utilisateurs',
          paragraphes: [
            "Les candidats restent seuls responsables du contenu de leur CV, de leur profil et des documents " +
              "qu'ils déposent sur la Plateforme. Ces contenus doivent être exacts et ne pas porter atteinte " +
              'aux droits de tiers.',
            'Les recruteurs et managers restent responsables du contenu des offres publiées et des ' +
              'communications envoyées via la Plateforme (notifications, emails automatiques).'
          ]
        },
        {
          titre: '4. Usage de l\'intelligence artificielle',
          paragraphes: [
            "Certaines fonctionnalités (analyse de CV, score de correspondance, assistant de rédaction " +
              "d'offres) reposent sur des traitements automatisés. Ces résultats sont fournis à titre " +
              "indicatif et n'engagent pas la décision finale, qui reste humaine (recruteur ou manager)."
          ]
        },
        {
          titre: '5. Suspension et résiliation',
          paragraphes: [
            "L'éditeur de la Plateforme se réserve le droit de suspendre ou de supprimer un compte en cas " +
              "d'usage frauduleux, de non-respect des présentes CGU ou d'inactivité prolongée."
          ]
        },
        {
          titre: '6. Évolution des CGU',
          paragraphes: [
            'Les présentes CGU peuvent être mises à jour à tout moment. La version en vigueur est celle ' +
              'publiée sur la présente page.'
          ]
        }
      ]
    },
    'mentions-legales': {
      type: 'mentions-legales',
      titre: 'Mentions légales',
      sections: [
        {
          titre: 'Éditeur de la plateforme',
          paragraphes: [
            'Cette plateforme est un projet développé dans le cadre d\'un stage / projet personnel de ' +
              "développement d'une application de recrutement assistée par IA.",
            'Pour toute question relative à ces mentions légales, un contact est disponible depuis la ' +
              'page « Signaler un problème » de votre espace connecté.'
          ]
        },
        {
          titre: 'Hébergement',
          paragraphes: [
            "L'application backend et la base de données sont hébergées sur l'environnement de " +
              "développement du projet. Les documents déposés par les utilisateurs (CV, pièces jointes) " +
              'sont stockés sur ce même environnement.'
          ]
        },
        {
          titre: 'Propriété intellectuelle',
          paragraphes: [
            "L'ensemble des éléments de la Plateforme (structure, textes, logos, code source) est protégé " +
              'au titre du droit de la propriété intellectuelle. Toute reproduction non autorisée est ' +
              'interdite.'
          ]
        },
        {
          titre: 'Responsabilité',
          paragraphes: [
            "L'éditeur met tout en œuvre pour assurer la disponibilité et l'exactitude des informations " +
              "diffusées sur la Plateforme, sans pouvoir garantir une disponibilité continue ni l'absence " +
              "d'erreurs."
          ]
        }
      ]
    },
    confidentialite: {
      type: 'confidentialite',
      titre: 'Politique de confidentialité',
      sections: [
        {
          titre: '1. Données collectées',
          paragraphes: [
            "La Plateforme collecte les données nécessaires à son fonctionnement : identité (nom, prénom), " +
              "coordonnées (email, téléphone), mot de passe (stocké de façon chiffrée, jamais en clair), " +
              'CV et informations de profil (expériences, compétences, certifications), historique des ' +
              'candidatures et des entretiens, et journaux techniques de connexion (date, succès/échec, ' +
              "appareil) utilisés pour la détection d'activité suspecte."
          ]
        },
        {
          titre: '2. Finalités du traitement',
          paragraphes: [
            'Ces données sont utilisées pour : la gestion des comptes et de l\'authentification, la mise ' +
              'en relation entre candidats et offres (y compris le calcul de scores de correspondance), ' +
              "l'envoi de notifications et d'emails liés au suivi des candidatures (changement de statut, " +
              "entretien planifié, décision finale, lettre d'offre), et la sécurité de la Plateforme " +
              '(détection de connexions inhabituelles).'
          ]
        },
        {
          titre: '3. Destinataires des données',
          paragraphes: [
            "Les données d'un candidat sont visibles par les recruteurs et managers de l'entreprise à " +
              "laquelle il postule, dans la limite de ce qui est nécessaire au traitement de sa " +
              "candidature. Elles ne sont jamais vendues ni transmises à des tiers à des fins commerciales."
          ]
        },
        {
          titre: '4. Conservation',
          paragraphes: [
            "Les données sont conservées pendant la durée nécessaire au traitement des candidatures et à " +
              "la gestion du compte utilisateur, puis supprimées ou anonymisées à la demande de " +
              "l'utilisateur."
          ]
        },
        {
          titre: '5. Vos droits',
          paragraphes: [
            "Vous disposez d'un droit d'accès, de rectification et de suppression de vos données, " +
              'exerçable directement depuis votre espace (profil, paramètres de sécurité) ou en contactant ' +
              "l'éditeur via la page « Signaler un problème »."
          ]
        },
        {
          titre: '6. Sécurité',
          paragraphes: [
            'Les mots de passe sont chiffrés, les liens de réinitialisation de mot de passe et de session ' +
              'sont à usage unique et à durée limitée, et les connexions sont journalisées pour permettre ' +
              "la détection d'anomalies (échecs de connexion répétés, activité inhabituelle)."
          ]
        }
      ]
    }
  };

  doc: LegalDocument | null = null;
  introuvable = false;

  ngOnInit(): void {
    this.charger(this.route.snapshot.paramMap.get('type'));

    this.route.paramMap.subscribe(params => {
      this.charger(params.get('type'));
      this.changeDetector.detectChanges();
    });
  }

  private charger(type: string | null): void {
    const document = type ? Legal.DOCUMENTS[type as LegalType] : undefined;

    if (!document) {
      this.introuvable = true;
      this.doc = null;
      return;
    }

    this.introuvable = false;
    this.doc = document;
  }
}
