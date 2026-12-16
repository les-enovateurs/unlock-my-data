import type { ServiceContact } from "@/lib/contacts";
import type { Playstore } from "@/lib/playstore";
/**
 * Types for the contribution system with review
 */

export type ServiceStatus = 'draft' | 'changes_requested' | 'published';

export interface ReviewItem {
  field: string;
  message: string;
  reviewer?: string;
  timestamp?: string;
}

export interface ServiceMetadata {
  status: ServiceStatus;
  review?: ReviewItem[];
  status_updated_at?: string;
  submitted_by?: string;
}

export interface ServiceData extends ServiceMetadata {
  // Champs requis
  name: string;
  created_at: string;
  created_by: string;
  updated_at: string;

  // Champs optionnels (structure complète du service)
  logo?: string;
  country_code?: string;
  belongs_to_group?: boolean;
  group_name?: string;
  permissions?: string;
  contacts?: ServiceContact[];
  easy_access_data?: string;
  need_id_card?: boolean;
  details_required_documents_fr?: string;
  details_required_documents_en?: string;
  data_access_via_postal?: boolean;
  data_access_via_form?: boolean;
  data_access_type_fr?: string;
  data_access_type_en?: string;
  data_access_via_email?: boolean;
  response_format_fr?: string;
  response_format_en?: string;
  example_data_export?: Array<{
    url: string;
    type: string;
    description_fr: string;
    description_en?: string;
    date: string;
  }>;
  example_form_export?: any[];
  message_exchange?: any[];
  url_export_fr?: string;
  url_export_en?: string;
  address_export?: string;
  response_delay_fr?: string;
  response_delay_en?: string;
  sanctioned_by_cnil?: boolean;
  sanction_details_fr?: string;
  sanction_details_en?: string;
  data_transfer_policy?: boolean;
  privacy_policy_quote_fr?: string;
  privacy_policy_quote_en?: string;
  transfer_destination_countries?: string[];
  outside_eu_storage?: boolean | null;
  comments?: string;
  better_alternative?: boolean;
  better_alternative_explication_fr?: string;
  better_alternative_explication_en?: string;
  playstore?: Playstore;
  alternatives?: string[];
  updated_by?: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

export interface ContributionStateEntry {
  type: 'submit' | 'review_added' | 'resubmit' | 'approved';
  by: string;
  date: string;
  status: ServiceStatus;
  fields_reviewed?: string[];
  reason?: string;
}

export interface MattermostMessage {
  text: string;
  attachments?: Array<{
    color: string;
    title: string;
    text: string;
    fields?: Array<{
      title: string;
      value: string;
      short: boolean;
    }>;
  }>;
}
