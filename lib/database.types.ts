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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      agent_approvals: {
        Row: {
          conversation_id: string
          created_at: string
          decided_at: string | null
          id: string
          input: Json
          result: Json | null
          status: string
          tool_name: string
          tool_use_id: string
          user_id: string
        }
        Insert: {
          conversation_id: string
          created_at?: string
          decided_at?: string | null
          id?: string
          input: Json
          result?: Json | null
          status?: string
          tool_name: string
          tool_use_id: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          decided_at?: string | null
          id?: string
          input?: Json
          result?: Json | null
          status?: string
          tool_name?: string
          tool_use_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_approvals_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "agent_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_approvals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_conversations: {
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
        Relationships: [
          {
            foreignKeyName: "agent_conversations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_messages: {
        Row: {
          content: Json
          conversation_id: string
          created_at: string
          id: string
          role: string
        }
        Insert: {
          content: Json
          conversation_id: string
          created_at?: string
          id?: string
          role: string
        }
        Update: {
          content?: Json
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "agent_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          value: string
        }
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string | null
          actor_id: string | null
          after: Json | null
          before: Json | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
        }
        Insert: {
          action?: string | null
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
        }
        Update: {
          action?: string | null
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      availability: {
        Row: {
          created_at: string
          employee_id: string
          end_at: string
          id: string
          kind: string
          note: string | null
          start_at: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          employee_id: string
          end_at: string
          id?: string
          kind?: string
          note?: string | null
          start_at: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          end_at?: string
          id?: string
          kind?: string
          note?: string | null
          start_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_members: {
        Row: {
          created_at: string
          id: string
          is_essential: boolean
          is_muted: boolean
          joined_at: string
          last_read_at: string | null
          left_at: string | null
          member_role: Database["public"]["Enums"]["chat_member_role"]
          room_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_essential?: boolean
          is_muted?: boolean
          joined_at?: string
          last_read_at?: string | null
          left_at?: string | null
          member_role?: Database["public"]["Enums"]["chat_member_role"]
          room_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_essential?: boolean
          is_muted?: boolean
          joined_at?: string
          last_read_at?: string | null
          left_at?: string | null
          member_role?: Database["public"]["Enums"]["chat_member_role"]
          room_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_members_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "chat_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_message_mentions: {
        Row: {
          created_at: string
          id: string
          mentioned_user_id: string
          message_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          mentioned_user_id: string
          message_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mentioned_user_id?: string
          message_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_message_mentions_mentioned_user_id_fkey"
            columns: ["mentioned_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_message_mentions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          attachment_meta: Json | null
          attachment_path: string | null
          body: string | null
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          is_announcement: boolean
          reply_to_id: string | null
          room_id: string
          sender_id: string | null
          updated_at: string
        }
        Insert: {
          attachment_meta?: Json | null
          attachment_path?: string | null
          body?: string | null
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          is_announcement?: boolean
          reply_to_id?: string | null
          room_id: string
          sender_id?: string | null
          updated_at?: string
        }
        Update: {
          attachment_meta?: Json | null
          attachment_path?: string | null
          body?: string | null
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          is_announcement?: boolean
          reply_to_id?: string | null
          room_id?: string
          sender_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "chat_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_pinned_messages: {
        Row: {
          created_at: string
          id: string
          message_id: string
          pinned_by: string | null
          room_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          pinned_by?: string | null
          room_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          pinned_by?: string | null
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_pinned_messages_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_pinned_messages_pinned_by_fkey"
            columns: ["pinned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_pinned_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "chat_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_rooms: {
        Row: {
          created_at: string
          created_by: string | null
          event_id: string | null
          id: string
          is_archived: boolean
          name: string | null
          type: Database["public"]["Enums"]["chat_room_type"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          event_id?: string | null
          id?: string
          is_archived?: boolean
          name?: string | null
          type: Database["public"]["Enums"]["chat_room_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          event_id?: string | null
          id?: string
          is_archived?: boolean
          name?: string | null
          type?: Database["public"]["Enums"]["chat_room_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_rooms_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_rooms_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      classifications: {
        Row: {
          active: boolean
          charge_rate_ordinary: number | null
          charge_rate_public_holiday: number | null
          charge_rate_saturday: number | null
          charge_rate_sunday: number | null
          color: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          pay_rate_ordinary: number | null
          pay_rate_public_holiday: number | null
          pay_rate_saturday: number | null
          pay_rate_sunday: number | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          charge_rate_ordinary?: number | null
          charge_rate_public_holiday?: number | null
          charge_rate_saturday?: number | null
          charge_rate_sunday?: number | null
          color?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          pay_rate_ordinary?: number | null
          pay_rate_public_holiday?: number | null
          pay_rate_saturday?: number | null
          pay_rate_sunday?: number | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          charge_rate_ordinary?: number | null
          charge_rate_public_holiday?: number | null
          charge_rate_saturday?: number | null
          charge_rate_sunday?: number | null
          color?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          pay_rate_ordinary?: number | null
          pay_rate_public_holiday?: number | null
          pay_rate_saturday?: number | null
          pay_rate_sunday?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      clock_entries: {
        Row: {
          break_ended_at: string | null
          break_minutes: number
          break_started_at: string | null
          clock_in_at: string | null
          clock_in_lat: number | null
          clock_in_lng: number | null
          clock_out_at: string | null
          clock_out_lat: number | null
          clock_out_lng: number | null
          created_at: string
          device_info: Json | null
          edit_reason: string | null
          edited_by: string | null
          employee_id: string | null
          event_id: string | null
          id: string
          note: string | null
          shift_id: string
          updated_at: string
        }
        Insert: {
          break_ended_at?: string | null
          break_minutes?: number
          break_started_at?: string | null
          clock_in_at?: string | null
          clock_in_lat?: number | null
          clock_in_lng?: number | null
          clock_out_at?: string | null
          clock_out_lat?: number | null
          clock_out_lng?: number | null
          created_at?: string
          device_info?: Json | null
          edit_reason?: string | null
          edited_by?: string | null
          employee_id?: string | null
          event_id?: string | null
          id?: string
          note?: string | null
          shift_id: string
          updated_at?: string
        }
        Update: {
          break_ended_at?: string | null
          break_minutes?: number
          break_started_at?: string | null
          clock_in_at?: string | null
          clock_in_lat?: number | null
          clock_in_lng?: number | null
          clock_out_at?: string | null
          clock_out_lat?: number | null
          clock_out_lng?: number | null
          created_at?: string
          device_info?: Json | null
          edit_reason?: string | null
          edited_by?: string | null
          employee_id?: string | null
          event_id?: string | null
          id?: string
          note?: string | null
          shift_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clock_entries_edited_by_fkey"
            columns: ["edited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clock_entries_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clock_entries_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clock_entries_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          created_at: string
          id: string
          kind: string | null
          mime_type: string | null
          original_filename: string | null
          owner_employee_id: string
          size_bytes: number | null
          storage_path: string
          updated_at: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          kind?: string | null
          mime_type?: string | null
          original_filename?: string | null
          owner_employee_id: string
          size_bytes?: number | null
          storage_path: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string | null
          mime_type?: string | null
          original_filename?: string | null
          owner_employee_id?: string
          size_bytes?: number | null
          storage_path?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_owner_employee_id_fkey"
            columns: ["owner_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_skills: {
        Row: {
          created_at: string
          employee_id: string
          id: string
          skill_id: string
        }
        Insert: {
          created_at?: string
          employee_id: string
          id?: string
          skill_id: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          id?: string
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_skills_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          archived_at: string | null
          classification_id: string | null
          created_at: string
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          emergency_contact_relationship: string | null
          employment_type: Database["public"]["Enums"]["employment_type"] | null
          id: string
          internal_notes: string | null
          onboarding_complete: boolean
          profile_id: string
          start_date: string | null
          status: Database["public"]["Enums"]["employee_status"]
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          classification_id?: string | null
          created_at?: string
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relationship?: string | null
          employment_type?:
            | Database["public"]["Enums"]["employment_type"]
            | null
          id?: string
          internal_notes?: string | null
          onboarding_complete?: boolean
          profile_id: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["employee_status"]
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          classification_id?: string | null
          created_at?: string
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relationship?: string | null
          employment_type?:
            | Database["public"]["Enums"]["employment_type"]
            | null
          id?: string
          internal_notes?: string | null
          onboarding_complete?: boolean
          profile_id?: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["employee_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employees_classification_id_fkey"
            columns: ["classification_id"]
            isOneToOne: false
            referencedRelation: "classifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          address: string | null
          bump_in_at: string | null
          bump_out_at: string | null
          client_name: string | null
          created_at: string
          created_by: string | null
          end_date: string | null
          id: string
          job_number: string | null
          name: string
          notes: string | null
          project_manager_id: string | null
          site_lead_id: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["event_status"]
          updated_at: string
          venue_name: string | null
        }
        Insert: {
          address?: string | null
          bump_in_at?: string | null
          bump_out_at?: string | null
          client_name?: string | null
          created_at?: string
          created_by?: string | null
          end_date?: string | null
          id?: string
          job_number?: string | null
          name: string
          notes?: string | null
          project_manager_id?: string | null
          site_lead_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["event_status"]
          updated_at?: string
          venue_name?: string | null
        }
        Update: {
          address?: string | null
          bump_in_at?: string | null
          bump_out_at?: string | null
          client_name?: string | null
          created_at?: string
          created_by?: string | null
          end_date?: string | null
          id?: string
          job_number?: string | null
          name?: string
          notes?: string | null
          project_manager_id?: string | null
          site_lead_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["event_status"]
          updated_at?: string
          venue_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_project_manager_id_fkey"
            columns: ["project_manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_site_lead_id_fkey"
            columns: ["site_lead_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      hitlist_task_photos: {
        Row: {
          annotations: Json | null
          caption: string | null
          created_at: string
          created_by: string | null
          height: number | null
          hitlist_id: string
          id: string
          original_path: string | null
          storage_path: string
          task_id: string
          width: number | null
        }
        Insert: {
          annotations?: Json | null
          caption?: string | null
          created_at?: string
          created_by?: string | null
          height?: number | null
          hitlist_id: string
          id?: string
          original_path?: string | null
          storage_path: string
          task_id: string
          width?: number | null
        }
        Update: {
          annotations?: Json | null
          caption?: string | null
          created_at?: string
          created_by?: string | null
          height?: number | null
          hitlist_id?: string
          id?: string
          original_path?: string | null
          storage_path?: string
          task_id?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hitlist_task_photos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hitlist_task_photos_hitlist_id_fkey"
            columns: ["hitlist_id"]
            isOneToOne: false
            referencedRelation: "hitlists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hitlist_task_photos_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "hitlist_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      hitlist_tasks: {
        Row: {
          assigned_employee_id: string | null
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by: string | null
          hitlist_id: string
          id: string
          is_priority: boolean
          notes: string | null
          position: number
          title: string
          updated_at: string
        }
        Insert: {
          assigned_employee_id?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          hitlist_id: string
          id?: string
          is_priority?: boolean
          notes?: string | null
          position?: number
          title: string
          updated_at?: string
        }
        Update: {
          assigned_employee_id?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          hitlist_id?: string
          id?: string
          is_priority?: boolean
          notes?: string | null
          position?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hitlist_tasks_assigned_employee_id_fkey"
            columns: ["assigned_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hitlist_tasks_completed_by_fkey"
            columns: ["completed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hitlist_tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hitlist_tasks_hitlist_id_fkey"
            columns: ["hitlist_id"]
            isOneToOne: false
            referencedRelation: "hitlists"
            referencedColumns: ["id"]
          },
        ]
      }
      hitlists: {
        Row: {
          closed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          event_id: string | null
          id: string
          name: string
          status: string
          supervisor_id: string | null
          updated_at: string
        }
        Insert: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_id?: string | null
          id?: string
          name: string
          status?: string
          supervisor_id?: string | null
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_id?: string | null
          id?: string
          name?: string
          status?: string
          supervisor_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hitlists_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hitlists_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hitlists_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      licence_types: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      licences: {
        Row: {
          created_at: string
          document_id: string | null
          employee_id: string
          expiry_date: string | null
          id: string
          issued_date: string | null
          licence_type_id: string | null
          no_expiry: boolean
          number: string | null
          other_description: string | null
          updated_at: string
          verified: boolean
        }
        Insert: {
          created_at?: string
          document_id?: string | null
          employee_id: string
          expiry_date?: string | null
          id?: string
          issued_date?: string | null
          licence_type_id?: string | null
          no_expiry?: boolean
          number?: string | null
          other_description?: string | null
          updated_at?: string
          verified?: boolean
        }
        Update: {
          created_at?: string
          document_id?: string | null
          employee_id?: string
          expiry_date?: string | null
          id?: string
          issued_date?: string | null
          licence_type_id?: string | null
          no_expiry?: boolean
          number?: string | null
          other_description?: string | null
          updated_at?: string
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "licences_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "licences_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "licences_licence_type_id_fkey"
            columns: ["licence_type_id"]
            isOneToOne: false
            referencedRelation: "licence_types"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          data: Json | null
          id: string
          priority: string
          read_at: string | null
          recipient_id: string
          title: string | null
          type: Database["public"]["Enums"]["notification_type"]
          updated_at: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          data?: Json | null
          id?: string
          priority?: string
          read_at?: string | null
          recipient_id: string
          title?: string | null
          type: Database["public"]["Enums"]["notification_type"]
          updated_at?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          data?: Json | null
          id?: string
          priority?: string
          read_at?: string | null
          recipient_id?: string
          title?: string | null
          type?: Database["public"]["Enums"]["notification_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_periods: {
        Row: {
          created_at: string
          end_date: string
          id: string
          label: string | null
          start_date: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          label?: string | null
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          label?: string | null
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          mobile: string | null
          preferred_name: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          mobile?: string | null
          preferred_name?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          mobile?: string | null
          preferred_name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      public_holidays: {
        Row: {
          created_at: string
          holiday_date: string
          id: string
          name: string
          region: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          holiday_date: string
          id?: string
          name: string
          region?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          holiday_date?: string
          id?: string
          name?: string
          region?: string
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string | null
          created_at: string
          endpoint: string
          id: string
          last_used_at: string | null
          p256dh: string | null
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth?: string | null
          created_at?: string
          endpoint: string
          id?: string
          last_used_at?: string | null
          p256dh?: string | null
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string | null
          created_at?: string
          endpoint?: string
          id?: string
          last_used_at?: string | null
          p256dh?: string | null
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      role_assignments: {
        Row: {
          created_at: string
          granted_by: string | null
          id: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          granted_by?: string | null
          id?: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_assignments_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shift_audit: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          before: Json | null
          created_at: string
          id: string
          reason: string | null
          shift_id: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          id?: string
          reason?: string | null
          shift_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          id?: string
          reason?: string | null
          shift_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shift_audit_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_audit_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      shifts: {
        Row: {
          assigned_employee_id: string | null
          break_minutes: number
          classification_id: string | null
          clock_status: Database["public"]["Enums"]["clock_status"]
          confirm_status: Database["public"]["Enums"]["shift_confirm_status"]
          created_at: string
          created_by: string | null
          end_at: string
          event_id: string | null
          id: string
          is_unscheduled: boolean
          location: string | null
          locked: boolean
          notes: string | null
          published_at: string | null
          report_to: string | null
          start_at: string
          updated_at: string
        }
        Insert: {
          assigned_employee_id?: string | null
          break_minutes?: number
          classification_id?: string | null
          clock_status?: Database["public"]["Enums"]["clock_status"]
          confirm_status?: Database["public"]["Enums"]["shift_confirm_status"]
          created_at?: string
          created_by?: string | null
          end_at: string
          event_id?: string | null
          id?: string
          is_unscheduled?: boolean
          location?: string | null
          locked?: boolean
          notes?: string | null
          published_at?: string | null
          report_to?: string | null
          start_at: string
          updated_at?: string
        }
        Update: {
          assigned_employee_id?: string | null
          break_minutes?: number
          classification_id?: string | null
          clock_status?: Database["public"]["Enums"]["clock_status"]
          confirm_status?: Database["public"]["Enums"]["shift_confirm_status"]
          created_at?: string
          created_by?: string | null
          end_at?: string
          event_id?: string | null
          id?: string
          is_unscheduled?: boolean
          location?: string | null
          locked?: boolean
          notes?: string | null
          published_at?: string | null
          report_to?: string | null
          start_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shifts_assigned_employee_id_fkey"
            columns: ["assigned_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_classification_id_fkey"
            columns: ["classification_id"]
            isOneToOne: false
            referencedRelation: "classifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      skills: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      timesheet_audit: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          before: Json | null
          created_at: string
          id: string
          reason: string | null
          timesheet_id: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          id?: string
          reason?: string | null
          timesheet_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          id?: string
          reason?: string | null
          timesheet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_audit_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_audit_timesheet_id_fkey"
            columns: ["timesheet_id"]
            isOneToOne: false
            referencedRelation: "timesheets"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheets: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          break_minutes: number
          clock_entry_id: string | null
          created_at: string
          edit_reason: string | null
          employee_id: string | null
          event_id: string | null
          exported_at: string | null
          id: string
          ordinary_minutes: number
          overtime_minutes: number
          pay_period_id: string | null
          public_holiday_minutes: number
          saturday_minutes: number
          shift_id: string
          site_lead_confirmed_at: string | null
          site_lead_confirmed_by: string | null
          status: Database["public"]["Enums"]["timesheet_status"]
          sunday_minutes: number
          toil_minutes: number
          updated_at: string
          worked_minutes: number
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          break_minutes?: number
          clock_entry_id?: string | null
          created_at?: string
          edit_reason?: string | null
          employee_id?: string | null
          event_id?: string | null
          exported_at?: string | null
          id?: string
          ordinary_minutes?: number
          overtime_minutes?: number
          pay_period_id?: string | null
          public_holiday_minutes?: number
          saturday_minutes?: number
          shift_id: string
          site_lead_confirmed_at?: string | null
          site_lead_confirmed_by?: string | null
          status?: Database["public"]["Enums"]["timesheet_status"]
          sunday_minutes?: number
          toil_minutes?: number
          updated_at?: string
          worked_minutes?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          break_minutes?: number
          clock_entry_id?: string | null
          created_at?: string
          edit_reason?: string | null
          employee_id?: string | null
          event_id?: string | null
          exported_at?: string | null
          id?: string
          ordinary_minutes?: number
          overtime_minutes?: number
          pay_period_id?: string | null
          public_holiday_minutes?: number
          saturday_minutes?: number
          shift_id?: string
          site_lead_confirmed_at?: string | null
          site_lead_confirmed_by?: string | null
          status?: Database["public"]["Enums"]["timesheet_status"]
          sunday_minutes?: number
          toil_minutes?: number
          updated_at?: string
          worked_minutes?: number
        }
        Relationships: [
          {
            foreignKeyName: "timesheets_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_clock_entry_id_fkey"
            columns: ["clock_entry_id"]
            isOneToOne: false
            referencedRelation: "clock_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_pay_period_id_fkey"
            columns: ["pay_period_id"]
            isOneToOne: false
            referencedRelation: "pay_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: true
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_site_lead_confirmed_by_fkey"
            columns: ["site_lead_confirmed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      agent_is_enabled: { Args: never; Returns: boolean }
      agent_is_room_member: { Args: { p_room_id: string }; Returns: boolean }
      agent_profile_id: { Args: never; Returns: string }
      amend_timesheet: {
        Args: {
          p_break_minutes: number
          p_clock_in: string
          p_clock_out: string
          p_reason: string
          p_timesheet_id: string
        }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          break_minutes: number
          clock_entry_id: string | null
          created_at: string
          edit_reason: string | null
          employee_id: string | null
          event_id: string | null
          exported_at: string | null
          id: string
          ordinary_minutes: number
          overtime_minutes: number
          pay_period_id: string | null
          public_holiday_minutes: number
          saturday_minutes: number
          shift_id: string
          site_lead_confirmed_at: string | null
          site_lead_confirmed_by: string | null
          status: Database["public"]["Enums"]["timesheet_status"]
          sunday_minutes: number
          toil_minutes: number
          updated_at: string
          worked_minutes: number
        }
        SetofOptions: {
          from: "*"
          to: "timesheets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      can_access_hitlist: { Args: { p_hitlist_id: string }; Returns: boolean }
      can_manage_hitlist: { Args: { p_hitlist_id: string }; Returns: boolean }
      can_write_hitlist: { Args: { p_hitlist_id: string }; Returns: boolean }
      clock_action: {
        Args: {
          p_action: string
          p_device?: Json
          p_lat?: number
          p_lng?: number
          p_note?: string
          p_shift_id: string
        }
        Returns: {
          break_ended_at: string | null
          break_minutes: number
          break_started_at: string | null
          clock_in_at: string | null
          clock_in_lat: number | null
          clock_in_lng: number | null
          clock_out_at: string | null
          clock_out_lat: number | null
          clock_out_lng: number | null
          created_at: string
          device_info: Json | null
          edit_reason: string | null
          edited_by: string | null
          employee_id: string | null
          event_id: string | null
          id: string
          note: string | null
          shift_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "clock_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      clock_in_unscheduled: {
        Args: {
          p_device?: Json
          p_event_id?: string
          p_lat?: number
          p_lng?: number
        }
        Returns: {
          assigned_employee_id: string | null
          break_minutes: number
          classification_id: string | null
          clock_status: Database["public"]["Enums"]["clock_status"]
          confirm_status: Database["public"]["Enums"]["shift_confirm_status"]
          created_at: string
          created_by: string | null
          end_at: string
          event_id: string | null
          id: string
          is_unscheduled: boolean
          location: string | null
          locked: boolean
          notes: string | null
          published_at: string | null
          report_to: string | null
          start_at: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "shifts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_timesheet: {
        Args: { p_timesheet_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          break_minutes: number
          clock_entry_id: string | null
          created_at: string
          edit_reason: string | null
          employee_id: string | null
          event_id: string | null
          exported_at: string | null
          id: string
          ordinary_minutes: number
          overtime_minutes: number
          pay_period_id: string | null
          public_holiday_minutes: number
          saturday_minutes: number
          shift_id: string
          site_lead_confirmed_at: string | null
          site_lead_confirmed_by: string | null
          status: Database["public"]["Enums"]["timesheet_status"]
          sunday_minutes: number
          toil_minutes: number
          updated_at: string
          worked_minutes: number
        }
        SetofOptions: {
          from: "*"
          to: "timesheets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_manual_timesheet: {
        Args: {
          p_break_minutes: number
          p_clock_in: string
          p_clock_out: string
          p_employee_id: string
          p_event_id?: string
          p_reason: string
        }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          break_minutes: number
          clock_entry_id: string | null
          created_at: string
          edit_reason: string | null
          employee_id: string | null
          event_id: string | null
          exported_at: string | null
          id: string
          ordinary_minutes: number
          overtime_minutes: number
          pay_period_id: string | null
          public_holiday_minutes: number
          saturday_minutes: number
          shift_id: string
          site_lead_confirmed_at: string | null
          site_lead_confirmed_by: string | null
          status: Database["public"]["Enums"]["timesheet_status"]
          sunday_minutes: number
          toil_minutes: number
          updated_at: string
          worked_minutes: number
        }
        SetofOptions: {
          from: "*"
          to: "timesheets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      current_employee_id: { Args: never; Returns: string }
      detach_user_for_deletion: {
        Args: { p_employee_id: string }
        Returns: string
      }
      get_or_create_pay_period: {
        Args: { p_day: string }
        Returns: {
          created_at: string
          end_date: string
          id: string
          label: string | null
          start_date: string
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "pay_periods"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      has_role: {
        Args: { roles: Database["public"]["Enums"]["user_role"][] }
        Returns: boolean
      }
      is_admin: { Args: never; Returns: boolean }
      is_event_member: { Args: { event_id: string }; Returns: boolean }
      is_room_member: { Args: { room_id: string }; Returns: boolean }
      is_site_lead_of: { Args: { event_id: string }; Returns: boolean }
      is_super_admin: { Args: never; Returns: boolean }
      list_clockable_events: {
        Args: never
        Returns: {
          id: string
          name: string
        }[]
      }
      list_hitlist_assignees: {
        Args: { p_hitlist_id: string }
        Returns: {
          avatar_url: string
          employee_id: string
          full_name: string
          preferred_name: string
          profile_id: string
        }[]
      }
      post_agent_message: {
        Args: { p_body: string; p_room_id: string; p_secret: string }
        Returns: string
      }
      respond_to_shift: {
        Args: { p_accept: boolean; p_shift_id: string }
        Returns: {
          assigned_employee_id: string | null
          break_minutes: number
          classification_id: string | null
          clock_status: Database["public"]["Enums"]["clock_status"]
          confirm_status: Database["public"]["Enums"]["shift_confirm_status"]
          created_at: string
          created_by: string | null
          end_at: string
          event_id: string | null
          id: string
          is_unscheduled: boolean
          location: string | null
          locked: boolean
          notes: string | null
          published_at: string | null
          report_to: string | null
          start_at: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "shifts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_agent_chat_membership: {
        Args: { p_enabled: boolean; p_room_id: string }
        Returns: undefined
      }
      try_uuid: { Args: { p: string }; Returns: string }
    }
    Enums: {
      chat_member_role: "owner" | "admin" | "member"
      chat_room_type: "company" | "event" | "direct"
      clock_status:
        | "not_started"
        | "clocked_in"
        | "on_break"
        | "clocked_out"
        | "missed"
      employee_status: "onboarding" | "active" | "inactive" | "archived"
      employment_type: "full_time" | "part_time" | "casual" | "contractor"
      event_status:
        | "draft"
        | "planning"
        | "roster_in_progress"
        | "published"
        | "live"
        | "completed"
        | "archived"
      notification_type:
        | "shift_assigned"
        | "shift_changed"
        | "shift_cancelled"
        | "shift_reminder"
        | "clock_reminder"
        | "missing_clock_out"
        | "timesheet_approved"
        | "chat_message"
        | "direct_message"
        | "announcement"
        | "mention"
        | "task_completed"
        | "task_assigned"
      pay_category:
        | "ordinary"
        | "saturday"
        | "sunday"
        | "public_holiday"
        | "overtime"
        | "toil"
      shift_confirm_status:
        | "not_sent"
        | "sent"
        | "viewed"
        | "accepted"
        | "declined"
        | "no_response"
        | "cancelled"
      timesheet_status:
        | "created"
        | "published"
        | "accepted"
        | "clock_in"
        | "clock_out"
        | "generated"
        | "site_lead_confirmed"
        | "admin_review"
        | "payroll_approved"
        | "exported"
        | "locked"
        | "rejected"
      user_role:
        | "super_admin"
        | "admin"
        | "scheduler"
        | "payroll"
        | "site_lead"
        | "employee"
        | "read_only_manager"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      chat_member_role: ["owner", "admin", "member"],
      chat_room_type: ["company", "event", "direct"],
      clock_status: [
        "not_started",
        "clocked_in",
        "on_break",
        "clocked_out",
        "missed",
      ],
      employee_status: ["onboarding", "active", "inactive", "archived"],
      employment_type: ["full_time", "part_time", "casual", "contractor"],
      event_status: [
        "draft",
        "planning",
        "roster_in_progress",
        "published",
        "live",
        "completed",
        "archived",
      ],
      notification_type: [
        "shift_assigned",
        "shift_changed",
        "shift_cancelled",
        "shift_reminder",
        "clock_reminder",
        "missing_clock_out",
        "timesheet_approved",
        "chat_message",
        "direct_message",
        "announcement",
        "mention",
        "task_completed",
        "task_assigned",
      ],
      pay_category: [
        "ordinary",
        "saturday",
        "sunday",
        "public_holiday",
        "overtime",
        "toil",
      ],
      shift_confirm_status: [
        "not_sent",
        "sent",
        "viewed",
        "accepted",
        "declined",
        "no_response",
        "cancelled",
      ],
      timesheet_status: [
        "created",
        "published",
        "accepted",
        "clock_in",
        "clock_out",
        "generated",
        "site_lead_confirmed",
        "admin_review",
        "payroll_approved",
        "exported",
        "locked",
        "rejected",
      ],
      user_role: [
        "super_admin",
        "admin",
        "scheduler",
        "payroll",
        "site_lead",
        "employee",
        "read_only_manager",
      ],
    },
  },
} as const
