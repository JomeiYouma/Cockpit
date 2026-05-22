export interface Document {
  idDocument: number;
  nom: string;
  description: string | null;
  categorie: string | null;
  nomFichier: string;
  cheminStockage: string;
  typeMime: string | null;
  tailleOctets: number;
  contactAssocie: number | null;
  organisationAssociee: number | null;
  projetAssocie: number | null;
  evenementAssocie: number | null;
  uploadedBy: number | null;
  dateCreation: Date;
}

export interface CreateDocumentInput {
  nom: string;
  description?: string;
  categorie?: string;
  nomFichier: string;
  cheminStockage: string;
  typeMime?: string;
  tailleOctets: number;
  contactAssocie?: number;
  organisationAssociee?: number;
  projetAssocie?: number;
  evenementAssocie?: number;
  uploadedBy: number;
}

export interface UpdateDocumentInput {
  nom?: string;
  description?: string | null;
  categorie?: string | null;
  contactAssocie?: number | null;
  organisationAssociee?: number | null;
  projetAssocie?: number | null;
  evenementAssocie?: number | null;
}

export interface ListDocumentsFilters {
  q?: string;
  categorie?: string;
  contactAssocie?: number;
  organisationAssociee?: number;
  projetAssocie?: number;
  evenementAssocie?: number;
  page: number;
  pageSize: number;
}
