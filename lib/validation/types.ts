import type { EntrepriseData } from "@/components/company/manual-components/types";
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

export interface ServiceData extends ServiceMetadata, EntrepriseData {
  created_at: string;
  created_by: string;
  updated_at: string;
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
