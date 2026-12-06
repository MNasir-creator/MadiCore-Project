export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      app_settings: {
        Row: {
          description: string | null;
          key: string;
          updated_at: string;
          updated_by: string | null;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          description?: string | null;
          key: string;
          updated_at?: string;
          updated_by?: string | null;
          value: NonNullable<Json>;
        };
        Update: {
          description?: string | null;
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
          value?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "app_settings_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      appointments: {
        Row: {
          appointment_type: Database["public"]["Enums"]["consultation_type"];
          cancellation_reason: string | null;
          clinic_location_id: string | null;
          created_at: string;
          doctor_id: string;
          ends_at: string;
          id: string;
          is_demo: boolean;
          meeting_url: string | null;
          patient_id: string;
          reason_for_visit: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["appointment_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          appointment_type: Database["public"]["Enums"]["consultation_type"];
          cancellation_reason?: string | null;
          clinic_location_id?: string | null;
          created_at?: string;
          doctor_id: string;
          ends_at: string;
          id?: string;
          is_demo?: boolean;
          meeting_url?: string | null;
          patient_id: string;
          reason_for_visit?: string | null;
          starts_at: string;
          status?: Database["public"]["Enums"]["appointment_status"];
          updated_at?: string;
        };
        Update: {
          appointment_type?: Database["public"]["Enums"]["consultation_type"];
          cancellation_reason?: string | null;
          clinic_location_id?: string | null;
          created_at?: string;
          doctor_id?: string;
          ends_at?: string;
          id?: string;
          is_demo?: boolean;
          meeting_url?: string | null;
          patient_id?: string;
          reason_for_visit?: string | null;
          starts_at?: string;
          status?: Database["public"]["Enums"]["appointment_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "appointments_clinic_location_id_fkey";
            columns: ["clinic_location_id"];
            isOneToOne: false;
            referencedRelation: "clinic_locations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_doctor_id_fkey";
            columns: ["doctor_id"];
            isOneToOne: false;
            referencedRelation: "doctor_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_patient_id_fkey";
            columns: ["patient_id"];
            isOneToOne: false;
            referencedRelation: "patient_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_user_id: string | null;
          created_at: string;
          entity_id: string | null;
          entity_type: string;
          id: string;
          metadata: NonNullable<Json>;
          request_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_user_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          entity_type: string;
          id?: string;
          metadata?: NonNullable<Json>;
          request_id?: string | null;
        };
        Update: {
          action?: string;
          actor_user_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string;
          id?: string;
          metadata?: NonNullable<Json>;
          request_id?: string | null;
        };
        Relationships: [];
      };
      chat_messages: {
        Row: {
          attachment_path: string | null;
          conversation_id: string;
          created_at: string;
          id: string;
          message_content: string | null;
          read_at: string | null;
          sender_id: string;
        };
        ComputedFields: never;
        Insert: {
          attachment_path?: string | null;
          conversation_id: string;
          created_at?: string;
          id?: string;
          message_content?: string | null;
          read_at?: string | null;
          sender_id: string;
        };
        Update: {
          attachment_path?: string | null;
          conversation_id?: string;
          created_at?: string;
          id?: string;
          message_content?: string | null;
          read_at?: string | null;
          sender_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      clinic_locations: {
        Row: {
          address: string | null;
          area: string;
          city: string;
          contact_number: string | null;
          created_at: string;
          id: string;
          is_active: boolean;
          is_demo: boolean;
          name: string;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          area: string;
          city: string;
          contact_number?: string | null;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          is_demo?: boolean;
          name: string;
          slug: string;
        };
        Update: {
          address?: string | null;
          area?: string;
          city?: string;
          contact_number?: string | null;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          is_demo?: boolean;
          name?: string;
          slug?: string;
        };
        Relationships: [];
      };
      concern_specializations: {
        Row: {
          concern_id: string;
          id: string;
          relevance_weight: number;
          specialization_id: string;
        };
        ComputedFields: never;
        Insert: {
          concern_id: string;
          id?: string;
          relevance_weight: number;
          specialization_id: string;
        };
        Update: {
          concern_id?: string;
          id?: string;
          relevance_weight?: number;
          specialization_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "concern_specializations_concern_id_fkey";
            columns: ["concern_id"];
            isOneToOne: false;
            referencedRelation: "medical_concerns";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "concern_specializations_specialization_id_fkey";
            columns: ["specialization_id"];
            isOneToOne: false;
            referencedRelation: "specializations";
            referencedColumns: ["id"];
          },
        ];
      };
      consultations: {
        Row: {
          appointment_id: string;
          clinical_notes: string | null;
          consultation_date: string;
          created_at: string;
          diagnosis: string | null;
          doctor_id: string;
          follow_up_date: string | null;
          id: string;
          patient_id: string;
          treatment_plan: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          appointment_id: string;
          clinical_notes?: string | null;
          consultation_date?: string;
          created_at?: string;
          diagnosis?: string | null;
          doctor_id: string;
          follow_up_date?: string | null;
          id?: string;
          patient_id: string;
          treatment_plan?: string | null;
          updated_at?: string;
        };
        Update: {
          appointment_id?: string;
          clinical_notes?: string | null;
          consultation_date?: string;
          created_at?: string;
          diagnosis?: string | null;
          doctor_id?: string;
          follow_up_date?: string | null;
          id?: string;
          patient_id?: string;
          treatment_plan?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "consultations_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: true;
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "consultations_doctor_id_fkey";
            columns: ["doctor_id"];
            isOneToOne: false;
            referencedRelation: "doctor_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "consultations_patient_id_fkey";
            columns: ["patient_id"];
            isOneToOne: false;
            referencedRelation: "patient_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      contact_messages: {
        Row: {
          created_at: string;
          email: string;
          handled: boolean;
          id: string;
          message: string;
          name: string;
          topic: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          handled?: boolean;
          id?: string;
          message: string;
          name: string;
          topic: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          handled?: boolean;
          id?: string;
          message?: string;
          name?: string;
          topic?: string;
        };
        Relationships: [];
      };
      conversations: {
        Row: {
          appointment_id: string | null;
          conversation_status: string;
          created_at: string;
          doctor_id: string;
          id: string;
          patient_id: string;
        };
        ComputedFields: never;
        Insert: {
          appointment_id?: string | null;
          conversation_status?: string;
          created_at?: string;
          doctor_id: string;
          id?: string;
          patient_id: string;
        };
        Update: {
          appointment_id?: string | null;
          conversation_status?: string;
          created_at?: string;
          doctor_id?: string;
          id?: string;
          patient_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_doctor_id_fkey";
            columns: ["doctor_id"];
            isOneToOne: false;
            referencedRelation: "doctor_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_patient_id_fkey";
            columns: ["patient_id"];
            isOneToOne: false;
            referencedRelation: "patient_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      doctor_applications: {
        Row: {
          admin_reviewed_at: string | null;
          admin_reviewed_by: string | null;
          application_status: Database["public"]["Enums"]["application_status"];
          created_at: string;
          credential_document_path: string | null;
          experience_years: number | null;
          id: string;
          institution: string | null;
          license_number: string;
          practice_country: string | null;
          professional_title: string;
          qualifications: NonNullable<Json>;
          rejection_reason: string | null;
          specialization_id: string | null;
          training_country: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          admin_reviewed_at?: string | null;
          admin_reviewed_by?: string | null;
          application_status?: Database["public"]["Enums"]["application_status"];
          created_at?: string;
          credential_document_path?: string | null;
          experience_years?: number | null;
          id?: string;
          institution?: string | null;
          license_number: string;
          practice_country?: string | null;
          professional_title: string;
          qualifications?: NonNullable<Json>;
          rejection_reason?: string | null;
          specialization_id?: string | null;
          training_country?: string | null;
          user_id: string;
        };
        Update: {
          admin_reviewed_at?: string | null;
          admin_reviewed_by?: string | null;
          application_status?: Database["public"]["Enums"]["application_status"];
          created_at?: string;
          credential_document_path?: string | null;
          experience_years?: number | null;
          id?: string;
          institution?: string | null;
          license_number?: string;
          practice_country?: string | null;
          professional_title?: string;
          qualifications?: NonNullable<Json>;
          rejection_reason?: string | null;
          specialization_id?: string | null;
          training_country?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "doctor_applications_admin_reviewed_by_fkey";
            columns: ["admin_reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "doctor_applications_specialization_id_fkey";
            columns: ["specialization_id"];
            isOneToOne: false;
            referencedRelation: "specializations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "doctor_applications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      doctor_availability: {
        Row: {
          clinic_location_id: string | null;
          consultation_type: Database["public"]["Enums"]["consultation_type"];
          day_of_week: number;
          doctor_id: string;
          end_time: string;
          id: string;
          is_active: boolean;
          slot_duration_minutes: number;
          start_time: string;
          timezone: string;
        };
        ComputedFields: never;
        Insert: {
          clinic_location_id?: string | null;
          consultation_type: Database["public"]["Enums"]["consultation_type"];
          day_of_week: number;
          doctor_id: string;
          end_time: string;
          id?: string;
          is_active?: boolean;
          slot_duration_minutes?: number;
          start_time: string;
          timezone?: string;
        };
        Update: {
          clinic_location_id?: string | null;
          consultation_type?: Database["public"]["Enums"]["consultation_type"];
          day_of_week?: number;
          doctor_id?: string;
          end_time?: string;
          id?: string;
          is_active?: boolean;
          slot_duration_minutes?: number;
          start_time?: string;
          timezone?: string;
        };
        Relationships: [
          {
            foreignKeyName: "doctor_availability_clinic_location_id_fkey";
            columns: ["clinic_location_id"];
            isOneToOne: false;
            referencedRelation: "clinic_locations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "doctor_availability_doctor_id_fkey";
            columns: ["doctor_id"];
            isOneToOne: false;
            referencedRelation: "doctor_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      doctor_directory_profiles: {
        Row: {
          consultation_fee: number;
          consultation_types: Database["public"]["Enums"]["consultation_type"][];
          demo_rating: number | null;
          demo_review_count: number | null;
          display_name: string;
          doctor_id: string;
          experience_years: number;
          id: string;
          is_demo: boolean;
          is_verified: boolean;
          languages: string[];
          practice_location: string | null;
          professional_title: string;
          public_biography: string | null;
          public_photo_path: string | null;
          public_qualifications: NonNullable<Json>;
          publication_status: Database["public"]["Enums"]["publication_status"];
          slug: string;
          training_country: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          consultation_fee?: number;
          consultation_types?: Database["public"]["Enums"]["consultation_type"][];
          demo_rating?: number | null;
          demo_review_count?: number | null;
          display_name: string;
          doctor_id: string;
          experience_years?: number;
          id?: string;
          is_demo?: boolean;
          is_verified?: boolean;
          languages?: string[];
          practice_location?: string | null;
          professional_title: string;
          public_biography?: string | null;
          public_photo_path?: string | null;
          public_qualifications?: NonNullable<Json>;
          publication_status?: Database["public"]["Enums"]["publication_status"];
          slug: string;
          training_country?: string | null;
          updated_at?: string;
        };
        Update: {
          consultation_fee?: number;
          consultation_types?: Database["public"]["Enums"]["consultation_type"][];
          demo_rating?: number | null;
          demo_review_count?: number | null;
          display_name?: string;
          doctor_id?: string;
          experience_years?: number;
          id?: string;
          is_demo?: boolean;
          is_verified?: boolean;
          languages?: string[];
          practice_location?: string | null;
          professional_title?: string;
          public_biography?: string | null;
          public_photo_path?: string | null;
          public_qualifications?: NonNullable<Json>;
          publication_status?: Database["public"]["Enums"]["publication_status"];
          slug?: string;
          training_country?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "doctor_directory_profiles_doctor_id_fkey";
            columns: ["doctor_id"];
            isOneToOne: true;
            referencedRelation: "doctor_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      doctor_outcome_metrics: {
        Row: {
          id: string;
          is_demo: boolean;
          outcome_definition: string;
          procedure_id: string;
          reporting_end: string;
          reporting_start: string;
          source_description: string;
          source_url: string | null;
          successful_outcomes: number;
          total_cases: number;
          verification_status: Database["public"]["Enums"]["verification_status"];
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          is_demo?: boolean;
          outcome_definition: string;
          procedure_id: string;
          reporting_end: string;
          reporting_start: string;
          source_description: string;
          source_url?: string | null;
          successful_outcomes: number;
          total_cases: number;
          verification_status?: Database["public"]["Enums"]["verification_status"];
        };
        Update: {
          id?: string;
          is_demo?: boolean;
          outcome_definition?: string;
          procedure_id?: string;
          reporting_end?: string;
          reporting_start?: string;
          source_description?: string;
          source_url?: string | null;
          successful_outcomes?: number;
          total_cases?: number;
          verification_status?: Database["public"]["Enums"]["verification_status"];
        };
        Relationships: [
          {
            foreignKeyName: "doctor_outcome_metrics_procedure_id_fkey";
            columns: ["procedure_id"];
            isOneToOne: false;
            referencedRelation: "doctor_procedures";
            referencedColumns: ["id"];
          },
        ];
      };
      doctor_procedures: {
        Row: {
          doctor_id: string;
          id: string;
          is_demo: boolean;
          procedure_name: string;
          specialty_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          doctor_id: string;
          id?: string;
          is_demo?: boolean;
          procedure_name: string;
          specialty_id?: string | null;
        };
        Update: {
          doctor_id?: string;
          id?: string;
          is_demo?: boolean;
          procedure_name?: string;
          specialty_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "doctor_procedures_doctor_id_fkey";
            columns: ["doctor_id"];
            isOneToOne: false;
            referencedRelation: "doctor_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "doctor_procedures_specialty_id_fkey";
            columns: ["specialty_id"];
            isOneToOne: false;
            referencedRelation: "specializations";
            referencedColumns: ["id"];
          },
        ];
      };
      doctor_profiles: {
        Row: {
          approved_at: string | null;
          biography: string | null;
          consultation_fee: number;
          consultation_types: Database["public"]["Enums"]["consultation_type"][];
          created_at: string;
          currency: string;
          experience_years: number;
          full_name: string;
          id: string;
          is_demo: boolean;
          languages: string[];
          practice_country: string;
          professional_title: string;
          seed_key: string | null;
          sub_specialization: string | null;
          training_country: string | null;
          training_institution: string | null;
          updated_at: string;
          user_id: string | null;
          verification_status: Database["public"]["Enums"]["verification_status"];
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string | null;
          biography?: string | null;
          consultation_fee?: number;
          consultation_types?: Database["public"]["Enums"]["consultation_type"][];
          created_at?: string;
          currency?: string;
          experience_years?: number;
          full_name: string;
          id?: string;
          is_demo?: boolean;
          languages?: string[];
          practice_country?: string;
          professional_title: string;
          seed_key?: string | null;
          sub_specialization?: string | null;
          training_country?: string | null;
          training_institution?: string | null;
          updated_at?: string;
          user_id?: string | null;
          verification_status?: Database["public"]["Enums"]["verification_status"];
        };
        Update: {
          approved_at?: string | null;
          biography?: string | null;
          consultation_fee?: number;
          consultation_types?: Database["public"]["Enums"]["consultation_type"][];
          created_at?: string;
          currency?: string;
          experience_years?: number;
          full_name?: string;
          id?: string;
          is_demo?: boolean;
          languages?: string[];
          practice_country?: string;
          professional_title?: string;
          seed_key?: string | null;
          sub_specialization?: string | null;
          training_country?: string | null;
          training_institution?: string | null;
          updated_at?: string;
          user_id?: string | null;
          verification_status?: Database["public"]["Enums"]["verification_status"];
        };
        Relationships: [
          {
            foreignKeyName: "doctor_profiles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      doctor_qualifications: {
        Row: {
          completion_year: number | null;
          doctor_id: string;
          id: string;
          institution_country: string | null;
          institution_name: string | null;
          is_demo: boolean;
          qualification: string;
          verification_status: Database["public"]["Enums"]["verification_status"];
        };
        ComputedFields: never;
        Insert: {
          completion_year?: number | null;
          doctor_id: string;
          id?: string;
          institution_country?: string | null;
          institution_name?: string | null;
          is_demo?: boolean;
          qualification: string;
          verification_status?: Database["public"]["Enums"]["verification_status"];
        };
        Update: {
          completion_year?: number | null;
          doctor_id?: string;
          id?: string;
          institution_country?: string | null;
          institution_name?: string | null;
          is_demo?: boolean;
          qualification?: string;
          verification_status?: Database["public"]["Enums"]["verification_status"];
        };
        Relationships: [
          {
            foreignKeyName: "doctor_qualifications_doctor_id_fkey";
            columns: ["doctor_id"];
            isOneToOne: false;
            referencedRelation: "doctor_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      doctor_reviews: {
        Row: {
          appointment_id: string;
          created_at: string;
          doctor_id: string;
          id: string;
          is_verified: boolean;
          patient_id: string;
          rating: number;
          review_text: string | null;
        };
        ComputedFields: never;
        Insert: {
          appointment_id: string;
          created_at?: string;
          doctor_id: string;
          id?: string;
          is_verified?: boolean;
          patient_id: string;
          rating: number;
          review_text?: string | null;
        };
        Update: {
          appointment_id?: string;
          created_at?: string;
          doctor_id?: string;
          id?: string;
          is_verified?: boolean;
          patient_id?: string;
          rating?: number;
          review_text?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "doctor_reviews_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: true;
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "doctor_reviews_doctor_id_fkey";
            columns: ["doctor_id"];
            isOneToOne: false;
            referencedRelation: "doctor_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "doctor_reviews_patient_id_fkey";
            columns: ["patient_id"];
            isOneToOne: false;
            referencedRelation: "patient_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      doctor_specializations: {
        Row: {
          doctor_id: string;
          id: string;
          is_primary: boolean;
          specialization_id: string;
        };
        ComputedFields: never;
        Insert: {
          doctor_id: string;
          id?: string;
          is_primary?: boolean;
          specialization_id: string;
        };
        Update: {
          doctor_id?: string;
          id?: string;
          is_primary?: boolean;
          specialization_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "doctor_specializations_doctor_id_fkey";
            columns: ["doctor_id"];
            isOneToOne: false;
            referencedRelation: "doctor_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "doctor_specializations_specialization_id_fkey";
            columns: ["specialization_id"];
            isOneToOne: false;
            referencedRelation: "specializations";
            referencedColumns: ["id"];
          },
        ];
      };
      doctor_time_off: {
        Row: {
          doctor_id: string;
          ends_at: string;
          id: string;
          reason: string | null;
          starts_at: string;
        };
        ComputedFields: never;
        Insert: {
          doctor_id: string;
          ends_at: string;
          id?: string;
          reason?: string | null;
          starts_at: string;
        };
        Update: {
          doctor_id?: string;
          ends_at?: string;
          id?: string;
          reason?: string | null;
          starts_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "doctor_time_off_doctor_id_fkey";
            columns: ["doctor_id"];
            isOneToOne: false;
            referencedRelation: "doctor_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_batches: {
        Row: {
          batch_number: string;
          created_at: string;
          expiry_date: string;
          id: string;
          medicine_id: string;
          purchase_price: number;
          selling_price: number;
          supplier_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          batch_number: string;
          created_at?: string;
          expiry_date: string;
          id?: string;
          medicine_id: string;
          purchase_price: number;
          selling_price: number;
          supplier_id?: string | null;
        };
        Update: {
          batch_number?: string;
          created_at?: string;
          expiry_date?: string;
          id?: string;
          medicine_id?: string;
          purchase_price?: number;
          selling_price?: number;
          supplier_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_batches_medicine_id_fkey";
            columns: ["medicine_id"];
            isOneToOne: false;
            referencedRelation: "medicines";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_batches_supplier_id_fkey";
            columns: ["supplier_id"];
            isOneToOne: false;
            referencedRelation: "suppliers";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_transactions: {
        Row: {
          batch_id: string;
          created_at: string;
          id: string;
          notes: string | null;
          performed_by: string | null;
          quantity_change: number;
          reference_number: string | null;
          transaction_type: Database["public"]["Enums"]["inventory_txn_type"];
        };
        ComputedFields: never;
        Insert: {
          batch_id: string;
          created_at?: string;
          id?: string;
          notes?: string | null;
          performed_by?: string | null;
          quantity_change: number;
          reference_number?: string | null;
          transaction_type: Database["public"]["Enums"]["inventory_txn_type"];
        };
        Update: {
          batch_id?: string;
          created_at?: string;
          id?: string;
          notes?: string | null;
          performed_by?: string | null;
          quantity_change?: number;
          reference_number?: string | null;
          transaction_type?: Database["public"]["Enums"]["inventory_txn_type"];
        };
        Relationships: [
          {
            foreignKeyName: "inventory_transactions_batch_id_fkey";
            columns: ["batch_id"];
            isOneToOne: false;
            referencedRelation: "inventory_batches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_transactions_batch_id_fkey";
            columns: ["batch_id"];
            isOneToOne: false;
            referencedRelation: "inventory_stock";
            referencedColumns: ["batch_id"];
          },
          {
            foreignKeyName: "inventory_transactions_performed_by_fkey";
            columns: ["performed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_items: {
        Row: {
          description: string;
          id: string;
          invoice_id: string;
          quantity: number;
          total: number | null;
          unit_price: number;
        };
        ComputedFields: never;
        Insert: {
          description: string;
          id?: string;
          invoice_id: string;
          quantity: number;
          total?: never;
          unit_price: number;
        };
        Update: {
          description?: string;
          id?: string;
          invoice_id?: string;
          quantity?: number;
          total?: never;
          unit_price?: number;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
        ];
      };
      invoices: {
        Row: {
          amount_paid: number;
          appointment_id: string | null;
          currency: string;
          discount: number;
          due_date: string | null;
          id: string;
          invoice_number: string;
          is_demo: boolean;
          issued_at: string;
          patient_id: string;
          payment_status: Database["public"]["Enums"]["payment_status"];
          subtotal: number;
          tax: number;
          total: number;
        };
        ComputedFields: never;
        Insert: {
          amount_paid?: number;
          appointment_id?: string | null;
          currency?: string;
          discount?: number;
          due_date?: string | null;
          id?: string;
          invoice_number?: string;
          is_demo?: boolean;
          issued_at?: string;
          patient_id: string;
          payment_status?: Database["public"]["Enums"]["payment_status"];
          subtotal?: number;
          tax?: number;
          total?: number;
        };
        Update: {
          amount_paid?: number;
          appointment_id?: string | null;
          currency?: string;
          discount?: number;
          due_date?: string | null;
          id?: string;
          invoice_number?: string;
          is_demo?: boolean;
          issued_at?: string;
          patient_id?: string;
          payment_status?: Database["public"]["Enums"]["payment_status"];
          subtotal?: number;
          tax?: number;
          total?: number;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_patient_id_fkey";
            columns: ["patient_id"];
            isOneToOne: false;
            referencedRelation: "patient_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      medical_concerns: {
        Row: {
          concern_name: string;
          description: string | null;
          id: string;
          is_active: boolean;
          keywords: string[];
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          concern_name: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          keywords?: string[];
          slug: string;
        };
        Update: {
          concern_name?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          keywords?: string[];
          slug?: string;
        };
        Relationships: [];
      };
      medical_records: {
        Row: {
          appointment_id: string | null;
          authored_by: string | null;
          created_at: string;
          doctor_id: string | null;
          document_path: string | null;
          id: string;
          patient_id: string;
          record_type: string;
          summary: string | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          appointment_id?: string | null;
          authored_by?: string | null;
          created_at?: string;
          doctor_id?: string | null;
          document_path?: string | null;
          id?: string;
          patient_id: string;
          record_type: string;
          summary?: string | null;
          title: string;
        };
        Update: {
          appointment_id?: string | null;
          authored_by?: string | null;
          created_at?: string;
          doctor_id?: string | null;
          document_path?: string | null;
          id?: string;
          patient_id?: string;
          record_type?: string;
          summary?: string | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "medical_records_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "medical_records_authored_by_fkey";
            columns: ["authored_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "medical_records_doctor_id_fkey";
            columns: ["doctor_id"];
            isOneToOne: false;
            referencedRelation: "doctor_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "medical_records_patient_id_fkey";
            columns: ["patient_id"];
            isOneToOne: false;
            referencedRelation: "patient_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      medicines: {
        Row: {
          category: string | null;
          created_at: string;
          generic_name: string | null;
          id: string;
          manufacturer: string | null;
          name: string;
          reorder_level: number;
        };
        ComputedFields: never;
        Insert: {
          category?: string | null;
          created_at?: string;
          generic_name?: string | null;
          id?: string;
          manufacturer?: string | null;
          name: string;
          reorder_level?: number;
        };
        Update: {
          category?: string | null;
          created_at?: string;
          generic_name?: string | null;
          id?: string;
          manufacturer?: string | null;
          name?: string;
          reorder_level?: number;
        };
        Relationships: [];
      };
      notification_outbox: {
        Row: {
          attempts: number;
          channel: Database["public"]["Enums"]["notification_channel"];
          created_at: string;
          delivery_status: Database["public"]["Enums"]["outbox_status"];
          id: string;
          idempotency_key: string;
          last_error: string | null;
          last_error_at: string | null;
          next_attempt_at: string;
          payload: NonNullable<Json>;
          sent_at: string | null;
          template_key: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          channel: Database["public"]["Enums"]["notification_channel"];
          created_at?: string;
          delivery_status?: Database["public"]["Enums"]["outbox_status"];
          id?: string;
          idempotency_key: string;
          last_error?: string | null;
          last_error_at?: string | null;
          next_attempt_at?: string;
          payload?: NonNullable<Json>;
          sent_at?: string | null;
          template_key: string;
          user_id: string;
        };
        Update: {
          attempts?: number;
          channel?: Database["public"]["Enums"]["notification_channel"];
          created_at?: string;
          delivery_status?: Database["public"]["Enums"]["outbox_status"];
          id?: string;
          idempotency_key?: string;
          last_error?: string | null;
          last_error_at?: string | null;
          next_attempt_at?: string;
          payload?: NonNullable<Json>;
          sent_at?: string | null;
          template_key?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_outbox_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_preferences: {
        Row: {
          email_enabled: boolean;
          id: string;
          in_app_enabled: boolean;
          sms_enabled: boolean;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          email_enabled?: boolean;
          id?: string;
          in_app_enabled?: boolean;
          sms_enabled?: boolean;
          user_id: string;
        };
        Update: {
          email_enabled?: boolean;
          id?: string;
          in_app_enabled?: boolean;
          sms_enabled?: boolean;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          created_at: string;
          id: string;
          is_read: boolean;
          link_path: string | null;
          message: string;
          notification_type: string;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_read?: boolean;
          link_path?: string | null;
          message: string;
          notification_type: string;
          title: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_read?: boolean;
          link_path?: string | null;
          message?: string;
          notification_type?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      patient_profiles: {
        Row: {
          address: string | null;
          allergies: string | null;
          city: string | null;
          created_at: string;
          date_of_birth: string | null;
          emergency_contact_name: string | null;
          emergency_contact_phone: string | null;
          gender: Database["public"]["Enums"]["gender"] | null;
          id: string;
          is_demo: boolean;
          medical_history: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          allergies?: string | null;
          city?: string | null;
          created_at?: string;
          date_of_birth?: string | null;
          emergency_contact_name?: string | null;
          emergency_contact_phone?: string | null;
          gender?: Database["public"]["Enums"]["gender"] | null;
          id?: string;
          is_demo?: boolean;
          medical_history?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          address?: string | null;
          allergies?: string | null;
          city?: string | null;
          created_at?: string;
          date_of_birth?: string | null;
          emergency_contact_name?: string | null;
          emergency_contact_phone?: string | null;
          gender?: Database["public"]["Enums"]["gender"] | null;
          id?: string;
          is_demo?: boolean;
          medical_history?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "patient_profiles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          id: string;
          invoice_id: string;
          method: string;
          paid_at: string;
          payment_status: Database["public"]["Enums"]["payment_record_status"];
          recorded_by: string | null;
          transaction_reference: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          id?: string;
          invoice_id: string;
          method: string;
          paid_at?: string;
          payment_status?: Database["public"]["Enums"]["payment_record_status"];
          recorded_by?: string | null;
          transaction_reference?: string | null;
        };
        Update: {
          amount?: number;
          id?: string;
          invoice_id?: string;
          method?: string;
          paid_at?: string;
          payment_status?: Database["public"]["Enums"]["payment_record_status"];
          recorded_by?: string | null;
          transaction_reference?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "payments_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      prescription_items: {
        Row: {
          dosage: string;
          duration: string;
          frequency: string;
          id: string;
          instructions: string | null;
          medicine_name: string;
          prescription_id: string;
          route: string;
        };
        ComputedFields: never;
        Insert: {
          dosage: string;
          duration: string;
          frequency: string;
          id?: string;
          instructions?: string | null;
          medicine_name: string;
          prescription_id: string;
          route: string;
        };
        Update: {
          dosage?: string;
          duration?: string;
          frequency?: string;
          id?: string;
          instructions?: string | null;
          medicine_name?: string;
          prescription_id?: string;
          route?: string;
        };
        Relationships: [
          {
            foreignKeyName: "prescription_items_prescription_id_fkey";
            columns: ["prescription_id"];
            isOneToOne: false;
            referencedRelation: "prescriptions";
            referencedColumns: ["id"];
          },
        ];
      };
      prescriptions: {
        Row: {
          consultation_id: string | null;
          created_at: string;
          diagnosis: string | null;
          doctor_id: string;
          document_path: string | null;
          finalized_at: string | null;
          id: string;
          instructions: string | null;
          patient_id: string;
          prescription_number: string;
          status: Database["public"]["Enums"]["prescription_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          consultation_id?: string | null;
          created_at?: string;
          diagnosis?: string | null;
          doctor_id: string;
          document_path?: string | null;
          finalized_at?: string | null;
          id?: string;
          instructions?: string | null;
          patient_id: string;
          prescription_number?: string;
          status?: Database["public"]["Enums"]["prescription_status"];
          updated_at?: string;
        };
        Update: {
          consultation_id?: string | null;
          created_at?: string;
          diagnosis?: string | null;
          doctor_id?: string;
          document_path?: string | null;
          finalized_at?: string | null;
          id?: string;
          instructions?: string | null;
          patient_id?: string;
          prescription_number?: string;
          status?: Database["public"]["Enums"]["prescription_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "prescriptions_consultation_id_fkey";
            columns: ["consultation_id"];
            isOneToOne: false;
            referencedRelation: "consultations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "prescriptions_doctor_id_fkey";
            columns: ["doctor_id"];
            isOneToOne: false;
            referencedRelation: "doctor_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "prescriptions_patient_id_fkey";
            columns: ["patient_id"];
            isOneToOne: false;
            referencedRelation: "patient_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          account_status: Database["public"]["Enums"]["account_status"];
          avatar_path: string | null;
          created_at: string;
          email_display: string | null;
          full_name: string;
          id: string;
          phone: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          account_status?: Database["public"]["Enums"]["account_status"];
          avatar_path?: string | null;
          created_at?: string;
          email_display?: string | null;
          full_name: string;
          id: string;
          phone?: string | null;
          updated_at?: string;
        };
        Update: {
          account_status?: Database["public"]["Enums"]["account_status"];
          avatar_path?: string | null;
          created_at?: string;
          email_display?: string | null;
          full_name?: string;
          id?: string;
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      purchase_order_items: {
        Row: {
          id: string;
          medicine_id: string;
          order_id: string;
          quantity: number;
          received_batch_id: string | null;
          received_quantity: number;
          unit_cost: number;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          medicine_id: string;
          order_id: string;
          quantity: number;
          received_batch_id?: string | null;
          received_quantity?: number;
          unit_cost?: number;
        };
        Update: {
          id?: string;
          medicine_id?: string;
          order_id?: string;
          quantity?: number;
          received_batch_id?: string | null;
          received_quantity?: number;
          unit_cost?: number;
        };
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_medicine_id_fkey";
            columns: ["medicine_id"];
            isOneToOne: false;
            referencedRelation: "medicines";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "purchase_order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "purchase_orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "purchase_order_items_received_batch_id_fkey";
            columns: ["received_batch_id"];
            isOneToOne: false;
            referencedRelation: "inventory_batches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "purchase_order_items_received_batch_id_fkey";
            columns: ["received_batch_id"];
            isOneToOne: false;
            referencedRelation: "inventory_stock";
            referencedColumns: ["batch_id"];
          },
        ];
      };
      purchase_orders: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          notes: string | null;
          order_number: string;
          ordered_at: string | null;
          received_at: string | null;
          status: string;
          supplier_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          notes?: string | null;
          order_number?: string;
          ordered_at?: string | null;
          received_at?: string | null;
          status?: string;
          supplier_id?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          notes?: string | null;
          order_number?: string;
          ordered_at?: string | null;
          received_at?: string | null;
          status?: string;
          supplier_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "purchase_orders_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey";
            columns: ["supplier_id"];
            isOneToOne: false;
            referencedRelation: "suppliers";
            referencedColumns: ["id"];
          },
        ];
      };
      specializations: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          is_active: boolean;
          name: string;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          slug: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          slug?: string;
        };
        Relationships: [];
      };
      suppliers: {
        Row: {
          address: string | null;
          contact_person: string | null;
          id: string;
          name: string;
          phone: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          contact_person?: string | null;
          id?: string;
          name: string;
          phone?: string | null;
        };
        Update: {
          address?: string | null;
          contact_person?: string | null;
          id?: string;
          name?: string;
          phone?: string | null;
        };
        Relationships: [];
      };
      uploaded_documents: {
        Row: {
          access_classification: Database["public"]["Enums"]["document_classification"];
          bucket_id: string;
          created_at: string;
          document_type: string;
          id: string;
          owner_id: string;
          storage_path: string;
        };
        ComputedFields: never;
        Insert: {
          access_classification?: Database["public"]["Enums"]["document_classification"];
          bucket_id: string;
          created_at?: string;
          document_type: string;
          id?: string;
          owner_id: string;
          storage_path: string;
        };
        Update: {
          access_classification?: Database["public"]["Enums"]["document_classification"];
          bucket_id?: string;
          created_at?: string;
          document_type?: string;
          id?: string;
          owner_id?: string;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "uploaded_documents_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          assigned_at: string;
          assigned_by: string | null;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_at?: string;
          assigned_by?: string | null;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          assigned_at?: string;
          assigned_by?: string | null;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_roles_assigned_by_fkey";
            columns: ["assigned_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_roles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      inventory_stock: {
        Row: {
          batch_id: string | null;
          batch_number: string | null;
          category: string | null;
          expiry_date: string | null;
          generic_name: string | null;
          is_expired: boolean | null;
          medicine_id: string | null;
          medicine_name: string | null;
          quantity: number | null;
          reorder_level: number | null;
          selling_price: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "inventory_batches_medicine_id_fkey";
            columns: ["medicine_id"];
            isOneToOne: false;
            referencedRelation: "medicines";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      admin_assign_role: {
        Args: {
          p_role: Database["public"]["Enums"]["app_role"];
          p_user_id: string;
        };
        Returns: undefined;
      };
      admin_grant_staff_role: {
        Args: {
          p_email: string;
          p_role: Database["public"]["Enums"]["app_role"];
        };
        Returns: undefined;
      };
      admin_list_staff: {
        Args: Record<PropertyKey, never>;
        Returns: {
          account_status: Database["public"]["Enums"]["account_status"];
          email: string;
          full_name: string;
          roles: Database["public"]["Enums"]["app_role"][];
          user_id: string;
        }[];
      };
      admin_outbox_stats: {
        Args: Record<PropertyKey, never>;
        Returns: {
          channel: Database["public"]["Enums"]["notification_channel"];
          delivery_status: Database["public"]["Enums"]["outbox_status"];
          oldest: string;
          total: number;
        }[];
      };
      admin_overview: { Args: { p_days?: number }; Returns: Json };
      admin_remove_staff_role: {
        Args: {
          p_role: Database["public"]["Enums"]["app_role"];
          p_user_id: string;
        };
        Returns: undefined;
      };
      admin_revoke_role: {
        Args: {
          p_role: Database["public"]["Enums"]["app_role"];
          p_user_id: string;
        };
        Returns: undefined;
      };
      admin_set_account_status: {
        Args: {
          p_status: Database["public"]["Enums"]["account_status"];
          p_user_id: string;
        };
        Returns: undefined;
      };
      admin_set_directory_publication: {
        Args: {
          p_doctor_id: string;
          p_status: Database["public"]["Enums"]["publication_status"];
        };
        Returns: undefined;
      };
      admin_set_matching_weights: {
        Args: { p_weights: Json };
        Returns: undefined;
      };
      approve_doctor_application: {
        Args: { p_application_id: string };
        Returns: string;
      };
      book_appointment: {
        Args: {
          p_doctor_id: string;
          p_reason?: string;
          p_starts_at: string;
          p_type: Database["public"]["Enums"]["consultation_type"];
        };
        Returns: string;
      };
      cancel_appointment: {
        Args: { p_appointment_id: string; p_reason: string };
        Returns: undefined;
      };
      doctor_set_appointment_status: {
        Args: {
          p_appointment_id: string;
          p_status: Database["public"]["Enums"]["appointment_status"];
        };
        Returns: undefined;
      };
      finalize_prescription: {
        Args: { p_prescription_id: string };
        Returns: undefined;
      };
      get_available_slots: {
        Args: {
          p_days?: number;
          p_doctor_id: string;
          p_type?: Database["public"]["Enums"]["consultation_type"];
        };
        Returns: {
          clinic_location_id: string;
          consultation_type: Database["public"]["Enums"]["consultation_type"];
          ends_at: string;
          starts_at: string;
        }[];
      };
      get_doctor_profile: { Args: { p_slug: string }; Returns: Json };
      get_my_context: { Args: Record<PropertyKey, never>; Returns: Json };
      mark_all_notifications_read: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      medicine_catalogue: {
        Args: Record<PropertyKey, never>;
        Returns: {
          category: string;
          generic_name: string;
          id: string;
          in_stock: boolean;
          name: string;
        }[];
      };
      outbox_claim: {
        Args: {
          p_channels: Database["public"]["Enums"]["notification_channel"][];
          p_limit?: number;
        };
        Returns: {
          appointment_starts_at: string;
          attempts: number;
          channel: Database["public"]["Enums"]["notification_channel"];
          doctor_name: string;
          id: string;
          payload: Json;
          recipient_email: string;
          recipient_name: string;
          recipient_phone: string;
          template_key: string;
        }[];
      };
      outbox_complete: {
        Args: { p_error?: string; p_id: string; p_ok: boolean };
        Returns: undefined;
      };
      pharmacy_add_to_order: {
        Args: {
          p_medicine_id: string;
          p_quantity: number;
          p_unit_cost?: number;
        };
        Returns: string;
      };
      pharmacy_cancel_order: {
        Args: { p_order_id: string };
        Returns: undefined;
      };
      pharmacy_dispense: {
        Args: { p_medicine_id: string; p_quantity: number; p_reference: string };
        Returns: number;
      };
      pharmacy_place_order: {
        Args: { p_notes?: string; p_order_id: string; p_supplier_id: string };
        Returns: undefined;
      };
      pharmacy_receive_order_item: {
        Args: {
          p_batch_number: string;
          p_expiry: string;
          p_item_id: string;
          p_selling_price: number;
        };
        Returns: string;
      };
      pharmacy_receive_stock: {
        Args: {
          p_batch_number: string;
          p_expiry: string;
          p_medicine_id: string;
          p_purchase_price: number;
          p_quantity: number;
          p_reference?: string;
          p_selling_price: number;
          p_supplier_id: string;
        };
        Returns: string;
      };
      pharmacy_remove_order_item: {
        Args: { p_item_id: string };
        Returns: undefined;
      };
      pharmacy_write_off_expired: {
        Args: { p_batch_id: string };
        Returns: number;
      };
      record_access_event: {
        Args: { p_action: string; p_entity_id: string; p_entity_type: string };
        Returns: undefined;
      };
      reject_doctor_application: {
        Args: { p_application_id: string; p_reason: string };
        Returns: undefined;
      };
      reschedule_appointment: {
        Args: { p_appointment_id: string; p_new_starts_at: string };
        Returns: undefined;
      };
      search_doctors: {
        Args: {
          p_city?: string;
          p_day?: number;
          p_limit?: number;
          p_mode?: Database["public"]["Enums"]["consultation_type"];
          p_offset?: number;
          p_query?: string;
          p_sort?: string;
          p_specialties?: string[];
          p_training_countries?: string[];
        };
        Returns: {
          consultation_fee: number;
          consultation_types: Database["public"]["Enums"]["consultation_type"][];
          demo_rating: number;
          demo_review_count: number;
          display_name: string;
          doctor_id: string;
          experience_years: number;
          is_demo: boolean;
          is_verified: boolean;
          languages: string[];
          next_available_date: string;
          practice_location: string;
          primary_specialty_name: string;
          primary_specialty_slug: string;
          professional_title: string;
          public_qualifications: Json;
          slug: string;
          total_count: number;
          training_country: string;
          verified_rating: number;
          verified_review_count: number;
        }[];
      };
      staff_list_patients: {
        Args: { p_limit?: number; p_offset?: number; p_search?: string };
        Returns: {
          account_status: Database["public"]["Enums"]["account_status"];
          city: string;
          email: string;
          full_name: string;
          outstanding: number;
          patient_id: string;
          phone: string;
          registered_at: string;
          total_appointments: number;
          total_count: number;
          upcoming: number;
          user_id: string;
        }[];
      };
      staff_patient_names: {
        Args: { p_ids: string[] };
        Returns: {
          full_name: string;
          patient_id: string;
          phone: string;
        }[];
      };
      staff_record_payment: {
        Args: {
          p_amount: number;
          p_invoice_id: string;
          p_method: string;
          p_reference?: string;
        };
        Returns: string;
      };
      staff_reverse_payment: {
        Args: { p_payment_id: string; p_reason: string };
        Returns: undefined;
      };
      staff_void_invoice: {
        Args: { p_invoice_id: string; p_reason: string };
        Returns: undefined;
      };
      start_conversation: { Args: { p_with: string }; Returns: string };
      void_prescription: {
        Args: { p_prescription_id: string; p_reason: string };
        Returns: undefined;
      };
    };
    Enums: {
      account_status: "active" | "suspended" | "deactivated";
      app_role: "patient" | "doctor" | "admin" | "receptionist" | "pharmacist";
      application_status: "pending_verification" | "approved" | "rejected" | "withdrawn";
      appointment_status: "pending" | "confirmed" | "checked_in" | "completed" | "cancelled" | "no_show";
      consultation_type: "in_person" | "online";
      document_classification: "public" | "internal" | "confidential_clinical";
      gender: "female" | "male" | "other" | "prefer_not_to_say";
      inventory_txn_type: "purchase" | "dispense" | "adjustment" | "return" | "expiry_writeoff";
      notification_channel: "in_app" | "email" | "sms";
      outbox_status: "pending" | "processing" | "sent" | "failed";
      payment_record_status: "recorded" | "confirmed" | "reversed";
      payment_status: "unpaid" | "partially_paid" | "paid" | "void";
      prescription_status: "draft" | "finalized" | "void";
      publication_status: "draft" | "published" | "unpublished";
      verification_status: "pending" | "verified" | "rejected" | "demo";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      account_status: ["active", "suspended", "deactivated"],
      app_role: ["patient", "doctor", "admin", "receptionist", "pharmacist"],
      application_status: ["pending_verification", "approved", "rejected", "withdrawn"],
      appointment_status: ["pending", "confirmed", "checked_in", "completed", "cancelled", "no_show"],
      consultation_type: ["in_person", "online"],
      document_classification: ["public", "internal", "confidential_clinical"],
      gender: ["female", "male", "other", "prefer_not_to_say"],
      inventory_txn_type: ["purchase", "dispense", "adjustment", "return", "expiry_writeoff"],
      notification_channel: ["in_app", "email", "sms"],
      outbox_status: ["pending", "processing", "sent", "failed"],
      payment_record_status: ["recorded", "confirmed", "reversed"],
      payment_status: ["unpaid", "partially_paid", "paid", "void"],
      prescription_status: ["draft", "finalized", "void"],
      publication_status: ["draft", "published", "unpublished"],
      verification_status: ["pending", "verified", "rejected", "demo"],
    },
  },
} as const;
