export interface NotionPage {
  idPage: string;
  titre: string;
  iconEmoji: string | null;
  url: string;
  markdownCache: string;
  lastEditedTime: Date;
  dateSync: Date;
}

export interface UpsertNotionPageInput {
  idPage: string;
  titre: string;
  iconEmoji?: string | null;
  url: string;
  markdownCache: string;
  lastEditedTime: Date;
}
