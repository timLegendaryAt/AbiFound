export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      abi_conversations: {
        Row: {
          created_at: string
          id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      abi_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          metadata: Json | null
          role: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          metadata?: Json | null
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "abi_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "abi_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          created_at: string
          id: string
          key: string
          updated_at: string
          value: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          key: string
          updated_at?: string
          value?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          updated_at?: string
          value?: string | null
        }
        Relationships: []
      }
      approval_requests: {
        Row: {
          assigned_to: string
          company_id: string
          created_at: string
          deferred_until: string | null
          description: string | null
          edited_payload: Json | null
          id: string
          original_payload: Json | null
          resolved_at: string | null
          resolved_by: string | null
          source: string
          source_reference_id: string | null
          status: Database["public"]["Enums"]["approval_status"]
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to: string
          company_id: string
          created_at?: string
          deferred_until?: string | null
          description?: string | null
          edited_payload?: Json | null
          id?: string
          original_payload?: Json | null
          resolved_at?: string | null
          resolved_by?: string | null
          source?: string
          source_reference_id?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string
          company_id?: string
          created_at?: string
          deferred_until?: string | null
          description?: string | null
          edited_payload?: Json | null
          id?: string
          original_payload?: Json | null
          resolved_at?: string | null
          resolved_by?: string | null
          source?: string
          source_reference_id?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      automagic_committed_designs: {
        Row: {
          committed_by: string
          created_at: string | null
          domain: string
          field_key: string
          id: string
          instruction: Json
          preset: string
          updated_at: string | null
        }
        Insert: {
          committed_by: string
          created_at?: string | null
          domain: string
          field_key: string
          id?: string
          instruction: Json
          preset?: string
          updated_at?: string | null
        }
        Update: {
          committed_by?: string
          created_at?: string | null
          domain?: string
          field_key?: string
          id?: string
          instruction?: Json
          preset?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      automagic_disabled_fields: {
        Row: {
          created_at: string
          disabled_by: string
          domain: string
          field_key: string
          id: string
        }
        Insert: {
          created_at?: string
          disabled_by: string
          domain: string
          field_key: string
          id?: string
        }
        Update: {
          created_at?: string
          disabled_by?: string
          domain?: string
          field_key?: string
          id?: string
        }
        Relationships: []
      }
      automagic_render_cache: {
        Row: {
          cache_key: string
          created_at: string
          id: string
          instruction: Json
        }
        Insert: {
          cache_key: string
          created_at?: string
          id?: string
          instruction: Json
        }
        Update: {
          cache_key?: string
          created_at?: string
          id?: string
          instruction?: Json
        }
        Relationships: []
      }
      calendar_event_participants: {
        Row: {
          company_id: string
          created_at: string
          email: string
          event_id: string
          id: string
          is_organizer: boolean
          name: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          email: string
          event_id: string
          id?: string
          is_organizer?: boolean
          name?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          email?: string
          event_id?: string
          id?: string
          is_organizer?: boolean
          name?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calendar_event_participants_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "calendar_events"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_events: {
        Row: {
          all_day: boolean
          attendee_emails: string[] | null
          attendees: string[] | null
          color: string | null
          company_id: string
          conferencing: Json | null
          created_at: string
          created_by: string
          description: string | null
          duration_minutes: number | null
          end_at: string
          event_type: string
          id: string
          location: string | null
          notes: string | null
          source_type: string
          start_at: string
          timezone: string
          title: string
          updated_at: string
        }
        Insert: {
          all_day?: boolean
          attendee_emails?: string[] | null
          attendees?: string[] | null
          color?: string | null
          company_id: string
          conferencing?: Json | null
          created_at?: string
          created_by: string
          description?: string | null
          duration_minutes?: number | null
          end_at: string
          event_type?: string
          id?: string
          location?: string | null
          notes?: string | null
          source_type?: string
          start_at: string
          timezone?: string
          title: string
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          attendee_emails?: string[] | null
          attendees?: string[] | null
          color?: string | null
          company_id?: string
          conferencing?: Json | null
          created_at?: string
          created_by?: string
          description?: string | null
          duration_minutes?: number | null
          end_at?: string
          event_type?: string
          id?: string
          location?: string | null
          notes?: string | null
          source_type?: string
          start_at?: string
          timezone?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      canvas_datapoint_settings: {
        Row: {
          created_at: string
          display_name: string | null
          domain: string
          field_key: string
          icon_name: string | null
          id: string
          is_enabled: boolean
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          domain: string
          field_key?: string
          icon_name?: string | null
          id?: string
          is_enabled?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          domain?: string
          field_key?: string
          icon_name?: string | null
          id?: string
          is_enabled?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      canvas_datapoints: {
        Row: {
          created_at: string
          data_type: Database["public"]["Enums"]["datapoint_type"]
          default_value: Json | null
          id: string
          level: number
          name: string
          parent_id: string | null
          select_options: Json | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          data_type?: Database["public"]["Enums"]["datapoint_type"]
          default_value?: Json | null
          id?: string
          level?: number
          name: string
          parent_id?: string | null
          select_options?: Json | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          data_type?: Database["public"]["Enums"]["datapoint_type"]
          default_value?: Json | null
          id?: string
          level?: number
          name?: string
          parent_id?: string | null
          select_options?: Json | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "canvas_datapoints_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "canvas_datapoints"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          company_email: string | null
          created_at: string
          id: string
          industry: string | null
          logo_dark_url: string | null
          logo_light_url: string | null
          name: string
          source: string | null
          tag: string | null
          tier: Database["public"]["Enums"]["subscription_tier"]
          updated_at: string
          website: string | null
        }
        Insert: {
          company_email?: string | null
          created_at?: string
          id?: string
          industry?: string | null
          logo_dark_url?: string | null
          logo_light_url?: string | null
          name: string
          source?: string | null
          tag?: string | null
          tier?: Database["public"]["Enums"]["subscription_tier"]
          updated_at?: string
          website?: string | null
        }
        Update: {
          company_email?: string | null
          created_at?: string
          id?: string
          industry?: string | null
          logo_dark_url?: string | null
          logo_light_url?: string | null
          name?: string
          source?: string | null
          tag?: string | null
          tier?: Database["public"]["Enums"]["subscription_tier"]
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      company_documents: {
        Row: {
          category: string
          company_id: string
          created_at: string
          description: string | null
          extracted_text: string | null
          extraction_status: string
          file_path: string
          file_size: number
          file_type: string
          id: string
          l2_domain: string | null
          l2_field_key: string | null
          name: string
          updated_at: string
          uploaded_by: string
        }
        Insert: {
          category?: string
          company_id: string
          created_at?: string
          description?: string | null
          extracted_text?: string | null
          extraction_status?: string
          file_path: string
          file_size: number
          file_type: string
          id?: string
          l2_domain?: string | null
          l2_field_key?: string | null
          name: string
          updated_at?: string
          uploaded_by: string
        }
        Update: {
          category?: string
          company_id?: string
          created_at?: string
          description?: string | null
          extracted_text?: string | null
          extraction_status?: string
          file_path?: string
          file_size?: number
          file_type?: string
          id?: string
          l2_domain?: string | null
          l2_field_key?: string | null
          name?: string
          updated_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_oauth_tokens: {
        Row: {
          access_token: string
          company_id: string
          created_at: string
          expires_at: string | null
          id: string
          metadata: Json | null
          provider: string
          refresh_token: string | null
          scopes: string[] | null
          updated_at: string
          user_id: string
        }
        Insert: {
          access_token: string
          company_id: string
          created_at?: string
          expires_at?: string | null
          id?: string
          metadata?: Json | null
          provider: string
          refresh_token?: string | null
          scopes?: string[] | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          company_id?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          metadata?: Json | null
          provider?: string
          refresh_token?: string | null
          scopes?: string[] | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      company_settings: {
        Row: {
          company_id: string
          created_at: string
          id: string
          key: string
          updated_at: string
          value: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          key: string
          updated_at?: string
          value?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          key?: string
          updated_at?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      condition_gates: {
        Row: {
          agent_name: string | null
          company_id: string
          condition_prompt: string | null
          confidence_threshold: number
          created_at: string
          description: string | null
          execution_target: string
          id: string
          is_active: boolean
          model: string | null
          name: string
          priority: number
          response_template: string | null
          sort_order: number
          streaming_response: string | null
          updated_at: string
        }
        Insert: {
          agent_name?: string | null
          company_id: string
          condition_prompt?: string | null
          confidence_threshold?: number
          created_at?: string
          description?: string | null
          execution_target?: string
          id?: string
          is_active?: boolean
          model?: string | null
          name: string
          priority?: number
          response_template?: string | null
          sort_order?: number
          streaming_response?: string | null
          updated_at?: string
        }
        Update: {
          agent_name?: string | null
          company_id?: string
          condition_prompt?: string | null
          confidence_threshold?: number
          created_at?: string
          description?: string | null
          execution_target?: string
          id?: string
          is_active?: boolean
          model?: string | null
          name?: string
          priority?: number
          response_template?: string | null
          sort_order?: number
          streaming_response?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "condition_gates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_participants: {
        Row: {
          conversation_id: string
          id: string
          joined_at: string
          last_read_at: string | null
          user_id: string
        }
        Insert: {
          conversation_id: string
          id?: string
          joined_at?: string
          last_read_at?: string | null
          user_id: string
        }
        Update: {
          conversation_id?: string
          id?: string
          joined_at?: string
          last_read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          created_by: string | null
          email_subject: string | null
          email_thread_id: string | null
          external_channel_id: string | null
          external_organization_id: string | null
          external_source: string | null
          id: string
          thread_participants: string[] | null
          title: string | null
          type: Database["public"]["Enums"]["conversation_type"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          email_subject?: string | null
          email_thread_id?: string | null
          external_channel_id?: string | null
          external_organization_id?: string | null
          external_source?: string | null
          id?: string
          thread_participants?: string[] | null
          title?: string | null
          type?: Database["public"]["Enums"]["conversation_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email_subject?: string | null
          email_thread_id?: string | null
          external_channel_id?: string | null
          external_organization_id?: string | null
          external_source?: string | null
          id?: string
          thread_participants?: string[] | null
          title?: string | null
          type?: Database["public"]["Enums"]["conversation_type"]
          updated_at?: string
        }
        Relationships: []
      }
      diligence_items: {
        Row: {
          attachment_urls: string[] | null
          category: string | null
          completed_at: string | null
          created_at: string
          description: string | null
          document_ids: string[] | null
          due_date: string | null
          external_item_id: string | null
          founder_response: string | null
          id: string
          notes: string | null
          plan_id: string
          priority: number
          required: boolean | null
          severity: string | null
          sort_order: number
          status: Database["public"]["Enums"]["diligence_item_status"]
          title: string
          updated_at: string
        }
        Insert: {
          attachment_urls?: string[] | null
          category?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          document_ids?: string[] | null
          due_date?: string | null
          external_item_id?: string | null
          founder_response?: string | null
          id?: string
          notes?: string | null
          plan_id: string
          priority?: number
          required?: boolean | null
          severity?: string | null
          sort_order?: number
          status?: Database["public"]["Enums"]["diligence_item_status"]
          title: string
          updated_at?: string
        }
        Update: {
          attachment_urls?: string[] | null
          category?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          document_ids?: string[] | null
          due_date?: string | null
          external_item_id?: string | null
          founder_response?: string | null
          id?: string
          notes?: string | null
          plan_id?: string
          priority?: number
          required?: boolean | null
          severity?: string | null
          sort_order?: number
          status?: Database["public"]["Enums"]["diligence_item_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "diligence_items_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "diligence_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      diligence_plans: {
        Row: {
          company_id: string
          created_at: string
          description: string | null
          due_date: string | null
          external_plan_id: string | null
          firm_id: string
          firm_logo_url: string | null
          firm_name: string
          id: string
          pipeline_company_uuid: string | null
          progress_percentage: number | null
          received_at: string
          status: Database["public"]["Enums"]["diligence_plan_status"]
          title: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          external_plan_id?: string | null
          firm_id: string
          firm_logo_url?: string | null
          firm_name: string
          id?: string
          pipeline_company_uuid?: string | null
          progress_percentage?: number | null
          received_at?: string
          status?: Database["public"]["Enums"]["diligence_plan_status"]
          title: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          external_plan_id?: string | null
          firm_id?: string
          firm_logo_url?: string | null
          firm_name?: string
          id?: string
          pipeline_company_uuid?: string | null
          progress_percentage?: number | null
          received_at?: string
          status?: Database["public"]["Enums"]["diligence_plan_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "diligence_plans_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      external_organizations: {
        Row: {
          created_at: string | null
          external_id: string
          id: string
          logo_url: string | null
          name: string
          source: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          external_id: string
          id?: string
          logo_url?: string | null
          name: string
          source?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          external_id?: string
          id?: string
          logo_url?: string | null
          name?: string
          source?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      firm_channels: {
        Row: {
          company_id: string | null
          created_at: string
          created_by_user_id: string | null
          external_channel_id: string | null
          external_company_uuid: string | null
          founder_name: string | null
          id: string
          last_message_at: string | null
          last_message_preview: string | null
          name: string
          organization_id: string
          participants: string[]
          related_organization_id: string | null
          related_user_id: string | null
          type: string
          updated_at: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          created_by_user_id?: string | null
          external_channel_id?: string | null
          external_company_uuid?: string | null
          founder_name?: string | null
          id?: string
          last_message_at?: string | null
          last_message_preview?: string | null
          name: string
          organization_id: string
          participants?: string[]
          related_organization_id?: string | null
          related_user_id?: string | null
          type?: string
          updated_at?: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          created_by_user_id?: string | null
          external_channel_id?: string | null
          external_company_uuid?: string | null
          founder_name?: string | null
          id?: string
          last_message_at?: string | null
          last_message_preview?: string | null
          name?: string
          organization_id?: string
          participants?: string[]
          related_organization_id?: string | null
          related_user_id?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      firm_messages: {
        Row: {
          channel_id: string
          content: string
          created_at: string
          edited_at: string | null
          external_message_id: string | null
          html_content: string | null
          id: string
          is_edited: boolean
          is_from_founder: boolean
          message_type: string | null
          metadata: Json
          organization_id: string
          read_by: string[]
          sender_avatar_url: string | null
          sender_id: string | null
          sender_name: string
          sender_organization_name: string | null
        }
        Insert: {
          channel_id: string
          content?: string
          created_at?: string
          edited_at?: string | null
          external_message_id?: string | null
          html_content?: string | null
          id?: string
          is_edited?: boolean
          is_from_founder?: boolean
          message_type?: string | null
          metadata?: Json
          organization_id: string
          read_by?: string[]
          sender_avatar_url?: string | null
          sender_id?: string | null
          sender_name?: string
          sender_organization_name?: string | null
        }
        Update: {
          channel_id?: string
          content?: string
          created_at?: string
          edited_at?: string | null
          external_message_id?: string | null
          html_content?: string | null
          id?: string
          is_edited?: boolean
          is_from_founder?: boolean
          message_type?: string | null
          metadata?: Json
          organization_id?: string
          read_by?: string[]
          sender_avatar_url?: string | null
          sender_id?: string | null
          sender_name?: string
          sender_organization_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "firm_messages_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "firm_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      form_elements: {
        Row: {
          created_at: string
          description: string | null
          form_id: string
          id: string
          required: boolean
          settings: Json | null
          sort_order: number
          title: string
          type: Database["public"]["Enums"]["form_element_type"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          form_id: string
          id?: string
          required?: boolean
          settings?: Json | null
          sort_order?: number
          title: string
          type: Database["public"]["Enums"]["form_element_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          form_id?: string
          id?: string
          required?: boolean
          settings?: Json | null
          sort_order?: number
          title?: string
          type?: Database["public"]["Enums"]["form_element_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_elements_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "forms"
            referencedColumns: ["id"]
          },
        ]
      }
      form_submissions: {
        Row: {
          company_id: string | null
          form_id: string
          id: string
          metadata: Json | null
          respondent_email: string | null
          respondent_name: string | null
          responses: Json
          submitted_at: string
        }
        Insert: {
          company_id?: string | null
          form_id: string
          id?: string
          metadata?: Json | null
          respondent_email?: string | null
          respondent_name?: string | null
          responses?: Json
          submitted_at?: string
        }
        Update: {
          company_id?: string | null
          form_id?: string
          id?: string
          metadata?: Json | null
          respondent_email?: string | null
          respondent_name?: string | null
          responses?: Json
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_submissions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_submissions_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "forms"
            referencedColumns: ["id"]
          },
        ]
      }
      forms: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          id: string
          name: string
          settings: Json | null
          status: Database["public"]["Enums"]["form_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          name: string
          settings?: Json | null
          status?: Database["public"]["Enums"]["form_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          name?: string
          settings?: Json | null
          status?: Database["public"]["Enums"]["form_status"]
          updated_at?: string
        }
        Relationships: []
      }
      impersonation_log: {
        Row: {
          admin_user_id: string
          ended_at: string | null
          id: string
          reason: string | null
          started_at: string
          target_user_id: string
        }
        Insert: {
          admin_user_id: string
          ended_at?: string | null
          id?: string
          reason?: string | null
          started_at?: string
          target_user_id: string
        }
        Update: {
          admin_user_id?: string
          ended_at?: string | null
          id?: string
          reason?: string | null
          started_at?: string
          target_user_id?: string
        }
        Relationships: []
      }
      l2_revision_requests: {
        Row: {
          company_id: string
          created_at: string
          document_id: string | null
          domain: string
          id: string
          l2_field_key: string
          revision_request: string | null
          submitted_by: string
          thoughts: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          document_id?: string | null
          domain: string
          id?: string
          l2_field_key: string
          revision_request?: string | null
          submitted_by: string
          thoughts?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          document_id?: string | null
          domain?: string
          id?: string
          l2_field_key?: string
          revision_request?: string | null
          submitted_by?: string
          thoughts?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "l2_revision_requests_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "company_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          created_at: string
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "firm_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          external_message_id: string | null
          external_sender_email: string | null
          external_sender_name: string | null
          html_content: string | null
          id: string
          is_external: boolean
          message_type: string | null
          sender_id: string | null
          subject: string | null
          updated_at: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          external_message_id?: string | null
          external_sender_email?: string | null
          external_sender_name?: string | null
          html_content?: string | null
          id?: string
          is_external?: boolean
          message_type?: string | null
          sender_id?: string | null
          subject?: string | null
          updated_at?: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          external_message_id?: string | null
          external_sender_email?: string | null
          external_sender_name?: string | null
          html_content?: string | null
          id?: string
          is_external?: boolean
          message_type?: string | null
          sender_id?: string | null
          subject?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          content: string
          created_at: string
          id: string
          read_at: string | null
          reference_id: string | null
          reference_type: string | null
          status: Database["public"]["Enums"]["notification_status"]
          title: string
          type: string | null
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          read_at?: string | null
          reference_id?: string | null
          reference_type?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          title: string
          type?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          read_at?: string | null
          reference_id?: string | null
          reference_type?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          title?: string
          type?: string | null
          user_id?: string
        }
        Relationships: []
      }
      onboarding_stages: {
        Row: {
          action_label: string | null
          action_url: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          overlay_content: string | null
          sort_order: number
          stage_key: string
          title: string
          updated_at: string
        }
        Insert: {
          action_label?: string | null
          action_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          overlay_content?: string | null
          sort_order?: number
          stage_key: string
          title: string
          updated_at?: string
        }
        Update: {
          action_label?: string | null
          action_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          overlay_content?: string | null
          sort_order?: number
          stage_key?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      orchestrator_tools: {
        Row: {
          agent_model: string | null
          agent_system_prompt: string | null
          agent_temperature: string | null
          approval_required: boolean
          channel_prompts: Json | null
          company_id: string
          created_at: string
          description: string | null
          disambiguation: string | null
          edge_function: string
          examples: string | null
          id: string
          input_schema: Json
          is_active: boolean
          name: string
          output_schema: Json
          sort_order: number
          updated_at: string
        }
        Insert: {
          agent_model?: string | null
          agent_system_prompt?: string | null
          agent_temperature?: string | null
          approval_required?: boolean
          channel_prompts?: Json | null
          company_id: string
          created_at?: string
          description?: string | null
          disambiguation?: string | null
          edge_function: string
          examples?: string | null
          id?: string
          input_schema?: Json
          is_active?: boolean
          name: string
          output_schema?: Json
          sort_order?: number
          updated_at?: string
        }
        Update: {
          agent_model?: string | null
          agent_system_prompt?: string | null
          agent_temperature?: string | null
          approval_required?: boolean
          channel_prompts?: Json | null
          company_id?: string
          created_at?: string
          description?: string | null
          disambiguation?: string | null
          edge_function?: string
          examples?: string | null
          id?: string
          input_schema?: Json
          is_active?: boolean
          name?: string
          output_schema?: Json
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orchestrator_tools_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      page_visibility_settings: {
        Row: {
          id: string
          is_visible: boolean
          page_key: string
          updated_at: string
        }
        Insert: {
          id?: string
          is_visible?: boolean
          page_key: string
          updated_at?: string
        }
        Update: {
          id?: string
          is_visible?: boolean
          page_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      platform_sync_log: {
        Row: {
          action: string
          created_at: string | null
          direction: string
          error_message: string | null
          id: string
          request_data: Json | null
          response_data: Json | null
          status: string
        }
        Insert: {
          action: string
          created_at?: string | null
          direction: string
          error_message?: string | null
          id?: string
          request_data?: Json | null
          response_data?: Json | null
          status: string
        }
        Update: {
          action?: string
          created_at?: string | null
          direction?: string
          error_message?: string | null
          id?: string
          request_data?: Json | null
          response_data?: Json | null
          status?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          company_id: string | null
          company_industry: string | null
          company_name: string | null
          company_role: Database["public"]["Enums"]["company_role"] | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          last_login: string | null
          logo_dark_url: string | null
          logo_light_url: string | null
          onboarding_completed: boolean
          source: string | null
          tag: string | null
          timezone: string | null
          updated_at: string
          user_email: string | null
          user_id: string
          website: string | null
          welcome_completed: boolean
        }
        Insert: {
          avatar_url?: string | null
          company_id?: string | null
          company_industry?: string | null
          company_name?: string | null
          company_role?: Database["public"]["Enums"]["company_role"] | null
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
          last_login?: string | null
          logo_dark_url?: string | null
          logo_light_url?: string | null
          onboarding_completed?: boolean
          source?: string | null
          tag?: string | null
          timezone?: string | null
          updated_at?: string
          user_email?: string | null
          user_id: string
          website?: string | null
          welcome_completed?: boolean
        }
        Update: {
          avatar_url?: string | null
          company_id?: string | null
          company_industry?: string | null
          company_name?: string | null
          company_role?: Database["public"]["Enums"]["company_role"] | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          last_login?: string | null
          logo_dark_url?: string | null
          logo_light_url?: string | null
          onboarding_completed?: boolean
          source?: string | null
          tag?: string | null
          timezone?: string | null
          updated_at?: string
          user_email?: string | null
          user_id?: string
          website?: string | null
          welcome_completed?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      revision_pool_items: {
        Row: {
          company_id: string
          content: string
          created_at: string
          domain: string
          id: string
          l2_field_key: string
          source: string
        }
        Insert: {
          company_id: string
          content: string
          created_at?: string
          domain: string
          id?: string
          l2_field_key: string
          source?: string
        }
        Update: {
          company_id?: string
          content?: string
          created_at?: string
          domain?: string
          id?: string
          l2_field_key?: string
          source?: string
        }
        Relationships: []
      }
      share_links: {
        Row: {
          company_id: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          is_active: boolean
          name: string | null
          page_type: Database["public"]["Enums"]["share_page_type"]
          source: string | null
          token: string
          updated_at: string
          visit_count: number
          visit_limit: number | null
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          name?: string | null
          page_type: Database["public"]["Enums"]["share_page_type"]
          source?: string | null
          token: string
          updated_at?: string
          visit_count?: number
          visit_limit?: number | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          name?: string | null
          page_type?: Database["public"]["Enums"]["share_page_type"]
          source?: string | null
          token?: string
          updated_at?: string
          visit_count?: number
          visit_limit?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "share_links_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      ssot_company_data: {
        Row: {
          company_id: string
          confidence: number | null
          created_at: string
          display_name: string | null
          domain: string
          field_key: string
          field_type: string
          field_version: number | null
          id: string
          is_primary_description: boolean | null
          is_primary_score: boolean | null
          is_scored: boolean | null
          level: string
          schema_version: string
          score: number | null
          score_reasoning: string | null
          synced_at: string
          updated_at: string
          value: Json | null
        }
        Insert: {
          company_id: string
          confidence?: number | null
          created_at?: string
          display_name?: string | null
          domain: string
          field_key: string
          field_type: string
          field_version?: number | null
          id?: string
          is_primary_description?: boolean | null
          is_primary_score?: boolean | null
          is_scored?: boolean | null
          level: string
          schema_version: string
          score?: number | null
          score_reasoning?: string | null
          synced_at?: string
          updated_at?: string
          value?: Json | null
        }
        Update: {
          company_id?: string
          confidence?: number | null
          created_at?: string
          display_name?: string | null
          domain?: string
          field_key?: string
          field_type?: string
          field_version?: number | null
          id?: string
          is_primary_description?: boolean | null
          is_primary_score?: boolean | null
          is_scored?: boolean | null
          level?: string
          schema_version?: string
          score?: number | null
          score_reasoning?: string | null
          synced_at?: string
          updated_at?: string
          value?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "ssot_company_data_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      ssot_context_fact_definitions: {
        Row: {
          allowed_values: Json | null
          category: string | null
          created_at: string | null
          default_domains: string[] | null
          display_name: string | null
          fact_key: string
          fact_type: string
          id: string
          schema_version: string
        }
        Insert: {
          allowed_values?: Json | null
          category?: string | null
          created_at?: string | null
          default_domains?: string[] | null
          display_name?: string | null
          fact_key: string
          fact_type: string
          id?: string
          schema_version: string
        }
        Update: {
          allowed_values?: Json | null
          category?: string | null
          created_at?: string | null
          default_domains?: string[] | null
          display_name?: string | null
          fact_key?: string
          fact_type?: string
          id?: string
          schema_version?: string
        }
        Relationships: []
      }
      ssot_context_facts: {
        Row: {
          category: string | null
          company_id: string
          created_at: string
          display_name: string | null
          domains: string[] | null
          fact_key: string
          id: string
          synced_at: string
          value: Json | null
        }
        Insert: {
          category?: string | null
          company_id: string
          created_at?: string
          display_name?: string | null
          domains?: string[] | null
          fact_key: string
          id?: string
          synced_at?: string
          value?: Json | null
        }
        Update: {
          category?: string | null
          company_id?: string
          created_at?: string
          display_name?: string | null
          domains?: string[] | null
          fact_key?: string
          id?: string
          synced_at?: string
          value?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "ssot_context_facts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      ssot_schema: {
        Row: {
          created_at: string
          domains: Json
          id: string
          version: string
        }
        Insert: {
          created_at?: string
          domains: Json
          id?: string
          version: string
        }
        Update: {
          created_at?: string
          domains?: Json
          id?: string
          version?: string
        }
        Relationships: []
      }
      task_assignment_reads: {
        Row: {
          created_at: string
          id: string
          read_at: string | null
          task_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          read_at?: string | null
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          read_at?: string | null
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_assignment_reads_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "workload_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_mention_reads: {
        Row: {
          created_at: string
          id: string
          read_at: string | null
          task_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          read_at?: string | null
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          read_at?: string | null
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_mention_reads_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "workload_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tier_definitions: {
        Row: {
          created_at: string
          cta_label: string | null
          description: string | null
          display_name: string
          features: Json
          id: string
          is_active: boolean
          is_highlighted: boolean
          price_label: string | null
          pricing_features: Json
          sort_order: number
          tier_key: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          cta_label?: string | null
          description?: string | null
          display_name: string
          features?: Json
          id?: string
          is_active?: boolean
          is_highlighted?: boolean
          price_label?: string | null
          pricing_features?: Json
          sort_order?: number
          tier_key: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          cta_label?: string | null
          description?: string | null
          display_name?: string
          features?: Json
          id?: string
          is_active?: boolean
          is_highlighted?: boolean
          price_label?: string | null
          pricing_features?: Json
          sort_order?: number
          tier_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      updates: {
        Row: {
          author_id: string
          content: string
          created_at: string
          external_update_id: string | null
          id: string
          image_url: string | null
          priority: string | null
          scheduled_for: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["update_status"]
          sync_error: string | null
          synced_at: string | null
          tag: string
          title: string
          updated_at: string
        }
        Insert: {
          author_id: string
          content: string
          created_at?: string
          external_update_id?: string | null
          id?: string
          image_url?: string | null
          priority?: string | null
          scheduled_for?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["update_status"]
          sync_error?: string | null
          synced_at?: string | null
          tag?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          external_update_id?: string | null
          id?: string
          image_url?: string | null
          priority?: string | null
          scheduled_for?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["update_status"]
          sync_error?: string | null
          synced_at?: string | null
          tag?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_availability_slots: {
        Row: {
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          is_enabled: boolean
          start_time: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          is_enabled?: boolean
          start_time: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          is_enabled?: boolean
          start_time?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_external_data: {
        Row: {
          company_id: string | null
          created_at: string | null
          data_type: string
          external_id: string | null
          field_label: string | null
          field_value: Json | null
          id: string
          source: string
          stage_name: string | null
          synced_at: string | null
          updated_at: string | null
          user_id: string
          version: number | null
        }
        Insert: {
          company_id?: string | null
          created_at?: string | null
          data_type: string
          external_id?: string | null
          field_label?: string | null
          field_value?: Json | null
          id?: string
          source: string
          stage_name?: string | null
          synced_at?: string | null
          updated_at?: string | null
          user_id: string
          version?: number | null
        }
        Update: {
          company_id?: string | null
          created_at?: string | null
          data_type?: string
          external_id?: string | null
          field_label?: string | null
          field_value?: Json | null
          id?: string
          source?: string
          stage_name?: string | null
          synced_at?: string | null
          updated_at?: string | null
          user_id?: string
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "user_external_data_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_onboarding_progress: {
        Row: {
          completed_at: string
          id: string
          stage_id: string
          user_id: string
        }
        Insert: {
          completed_at?: string
          id?: string
          stage_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          id?: string
          stage_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_onboarding_progress_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "onboarding_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      user_relationships: {
        Row: {
          avatar_url: string | null
          company: string | null
          company_id: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          priority: number | null
          tag: string | null
          type: Database["public"]["Enums"]["relationship_type"]
          updated_at: string
          user_id: string
          website: string | null
        }
        Insert: {
          avatar_url?: string | null
          company?: string | null
          company_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          priority?: number | null
          tag?: string | null
          type?: Database["public"]["Enums"]["relationship_type"]
          updated_at?: string
          user_id: string
          website?: string | null
        }
        Update: {
          avatar_url?: string | null
          company?: string | null
          company_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          priority?: number | null
          tag?: string | null
          type?: Database["public"]["Enums"]["relationship_type"]
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      workflow_planner_logs: {
        Row: {
          company_id: string
          created_at: string
          created_workflow_run_id: string | null
          duration_ms: number | null
          error: string | null
          extra_context: string | null
          id: string
          input_messages: Json | null
          matched_gates: Json | null
          plan_output: Json | null
          plan_summary: string | null
          step_count: number
          trigger_source: string
          user_id: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          created_workflow_run_id?: string | null
          duration_ms?: number | null
          error?: string | null
          extra_context?: string | null
          id?: string
          input_messages?: Json | null
          matched_gates?: Json | null
          plan_output?: Json | null
          plan_summary?: string | null
          step_count?: number
          trigger_source?: string
          user_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_workflow_run_id?: string | null
          duration_ms?: number | null
          error?: string | null
          extra_context?: string | null
          id?: string
          input_messages?: Json | null
          matched_gates?: Json | null
          plan_output?: Json | null
          plan_summary?: string | null
          step_count?: number
          trigger_source?: string
          user_id?: string | null
        }
        Relationships: []
      }
      workflow_runs: {
        Row: {
          company_id: string
          completed_at: string | null
          created_at: string
          id: string
          interim_message: string | null
          max_reminders: number
          plan_steps: Json | null
          raw_message: string | null
          reminder_count: number
          resume_after: string | null
          status: string
          steps: Json
          trigger_ref_id: string | null
          trigger_source: string
          trigger_summary: string | null
          triggered_by: string | null
          user_context: string | null
          waiting_for: string | null
          waiting_step_index: number | null
        }
        Insert: {
          company_id: string
          completed_at?: string | null
          created_at?: string
          id?: string
          interim_message?: string | null
          max_reminders?: number
          plan_steps?: Json | null
          raw_message?: string | null
          reminder_count?: number
          resume_after?: string | null
          status?: string
          steps?: Json
          trigger_ref_id?: string | null
          trigger_source?: string
          trigger_summary?: string | null
          triggered_by?: string | null
          user_context?: string | null
          waiting_for?: string | null
          waiting_step_index?: number | null
        }
        Update: {
          company_id?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          interim_message?: string | null
          max_reminders?: number
          plan_steps?: Json | null
          raw_message?: string | null
          reminder_count?: number
          resume_after?: string | null
          status?: string
          steps?: Json
          trigger_ref_id?: string | null
          trigger_source?: string
          trigger_summary?: string | null
          triggered_by?: string | null
          user_context?: string | null
          waiting_for?: string | null
          waiting_step_index?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "workflow_runs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      workload_areas: {
        Row: {
          color: string | null
          company_id: string
          created_at: string
          created_by: string | null
          icon: string | null
          id: string
          is_private: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          color?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          icon?: string | null
          id?: string
          is_private?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          color?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          icon?: string | null
          id?: string
          is_private?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workload_areas_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      workload_projects: {
        Row: {
          area_id: string
          common_tags: string[] | null
          created_at: string
          description: string | null
          id: string
          name: string
          priority: number
          priority_labels: Json | null
          status: Database["public"]["Enums"]["project_status"]
          updated_at: string
          view_mode: string | null
        }
        Insert: {
          area_id: string
          common_tags?: string[] | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          priority?: number
          priority_labels?: Json | null
          status?: Database["public"]["Enums"]["project_status"]
          updated_at?: string
          view_mode?: string | null
        }
        Update: {
          area_id?: string
          common_tags?: string[] | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          priority?: number
          priority_labels?: Json | null
          status?: Database["public"]["Enums"]["project_status"]
          updated_at?: string
          view_mode?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workload_projects_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "workload_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      workload_task_groups: {
        Row: {
          created_at: string
          id: string
          name: string
          priority_labels: Json | null
          project_id: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          priority_labels?: Json | null
          project_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          priority_labels?: Json | null
          project_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workload_task_groups_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "workload_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      workload_tasks: {
        Row: {
          assigned_to: string | null
          completed: boolean
          created_at: string
          details: string | null
          due_date: string | null
          due_notification_sent: boolean | null
          group_id: string | null
          id: string
          priority: number
          priority_level: Database["public"]["Enums"]["task_priority"]
          project_id: string
          related_project_id: string | null
          related_relationship_id: string | null
          reminder_at: string | null
          reminder_sent: boolean
          repeat_type: Database["public"]["Enums"]["task_repeat"]
          tags: string[] | null
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          completed?: boolean
          created_at?: string
          details?: string | null
          due_date?: string | null
          due_notification_sent?: boolean | null
          group_id?: string | null
          id?: string
          priority?: number
          priority_level?: Database["public"]["Enums"]["task_priority"]
          project_id: string
          related_project_id?: string | null
          related_relationship_id?: string | null
          reminder_at?: string | null
          reminder_sent?: boolean
          repeat_type?: Database["public"]["Enums"]["task_repeat"]
          tags?: string[] | null
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          completed?: boolean
          created_at?: string
          details?: string | null
          due_date?: string | null
          due_notification_sent?: boolean | null
          group_id?: string | null
          id?: string
          priority?: number
          priority_level?: Database["public"]["Enums"]["task_priority"]
          project_id?: string
          related_project_id?: string | null
          related_relationship_id?: string | null
          reminder_at?: string | null
          reminder_sent?: boolean
          repeat_type?: Database["public"]["Enums"]["task_repeat"]
          tags?: string[] | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workload_tasks_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "workload_task_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workload_tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "workload_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workload_tasks_related_project_id_fkey"
            columns: ["related_project_id"]
            isOneToOne: false
            referencedRelation: "workload_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workload_tasks_related_relationship_id_fkey"
            columns: ["related_relationship_id"]
            isOneToOne: false
            referencedRelation: "user_relationships"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_company_tier: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["subscription_tier"]
      }
      get_conversation_participant_profiles: {
        Args: { p_conversation_id: string }
        Returns: {
          avatar_url: string
          email: string
          full_name: string
          user_id: string
        }[]
      }
      get_user_company_id: { Args: { _user_id: string }; Returns: string }
      has_company_role: {
        Args: {
          _role: Database["public"]["Enums"]["company_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_area_owner: {
        Args: { _area_id: string; _user_id: string }
        Returns: boolean
      }
      is_conversation_participant: {
        Args: { _conversation_id: string; _user_id: string }
        Returns: boolean
      }
      is_project_owner: {
        Args: { _project_id: string; _user_id: string }
        Returns: boolean
      }
      is_same_company: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
      approval_status: "pending" | "approved" | "rejected" | "deferred"
      company_role: "owner" | "admin" | "member"
      conversation_type: "direct" | "group" | "external"
      datapoint_type:
        | "text"
        | "number"
        | "currency"
        | "date"
        | "select"
        | "boolean"
      diligence_item_status:
        | "not_started"
        | "in_progress"
        | "submitted"
        | "approved"
        | "rejected"
      diligence_plan_status: "pending" | "in_progress" | "completed" | "expired"
      form_element_type:
        | "screen"
        | "exit_screen"
        | "short_text"
        | "long_text"
        | "number"
        | "first_name"
        | "last_name"
        | "email"
        | "business_name"
        | "website"
        | "linkedin_profile"
        | "multiple_choice"
        | "checkbox"
        | "dropdown"
        | "hang_screen"
        | "logo_upload"
      form_status: "draft" | "published" | "archived"
      notification_status: "unread" | "read" | "saved" | "archived"
      project_status: "active" | "completed" | "on_hold"
      relationship_type: "investor" | "firm" | "founder" | "vendor" | "other"
      share_page_type: "canvas" | "report" | "deck" | "dashboard"
      subscription_tier: "free" | "tier1"
      task_priority: "none" | "low" | "medium" | "high" | "urgent"
      task_repeat: "none" | "daily" | "weekly" | "monthly"
      update_status: "draft" | "sent" | "scheduled"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
      approval_status: ["pending", "approved", "rejected", "deferred"],
      company_role: ["owner", "admin", "member"],
      conversation_type: ["direct", "group", "external"],
      datapoint_type: [
        "text",
        "number",
        "currency",
        "date",
        "select",
        "boolean",
      ],
      diligence_item_status: [
        "not_started",
        "in_progress",
        "submitted",
        "approved",
        "rejected",
      ],
      diligence_plan_status: ["pending", "in_progress", "completed", "expired"],
      form_element_type: [
        "screen",
        "exit_screen",
        "short_text",
        "long_text",
        "number",
        "first_name",
        "last_name",
        "email",
        "business_name",
        "website",
        "linkedin_profile",
        "multiple_choice",
        "checkbox",
        "dropdown",
        "hang_screen",
        "logo_upload",
      ],
      form_status: ["draft", "published", "archived"],
      notification_status: ["unread", "read", "saved", "archived"],
      project_status: ["active", "completed", "on_hold"],
      relationship_type: ["investor", "firm", "founder", "vendor", "other"],
      share_page_type: ["canvas", "report", "deck", "dashboard"],
      subscription_tier: ["free", "tier1"],
      task_priority: ["none", "low", "medium", "high", "urgent"],
      task_repeat: ["none", "daily", "weekly", "monthly"],
      update_status: ["draft", "sent", "scheduled"],
    },
  },
} as const
