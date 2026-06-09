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
    PostgrestVersion: "13.0.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string | null
          created_at: string | null
          id: string
          ip_address: unknown
          metadata: Json | null
          org_id: string | null
          resource_id: string | null
          resource_type: string | null
          user_id: string | null
        }
        Insert: {
          action?: string | null
          created_at?: string | null
          id?: string
          ip_address?: unknown
          metadata?: Json | null
          org_id?: string | null
          resource_id?: string | null
          resource_type?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string | null
          created_at?: string | null
          id?: string
          ip_address?: unknown
          metadata?: Json | null
          org_id?: string | null
          resource_id?: string | null
          resource_type?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_subscriptions: {
        Row: {
          active_employees: number | null
          billing_cycle: string | null
          created_at: string | null
          id: string
          mrr: number | null
          next_billing_date: string | null
          org_id: string | null
          pepm_rate: number | null
          plan_type: string | null
          status: string | null
        }
        Insert: {
          active_employees?: number | null
          billing_cycle?: string | null
          created_at?: string | null
          id?: string
          mrr?: number | null
          next_billing_date?: string | null
          org_id?: string | null
          pepm_rate?: number | null
          plan_type?: string | null
          status?: string | null
        }
        Update: {
          active_employees?: number | null
          billing_cycle?: string | null
          created_at?: string | null
          id?: string
          mrr?: number | null
          next_billing_date?: string | null
          org_id?: string | null
          pepm_rate?: number | null
          plan_type?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_subscriptions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_interactions: {
        Row: {
          anon_id: string
          bot_reply: string
          conversation_turn: number
          created_at: string | null
          detected_emotion: string
          emotion_score: number
          id: string
          session_id: string | null
          timestamp: string
          topic: string | null
          user_message: string
        }
        Insert: {
          anon_id: string
          bot_reply: string
          conversation_turn: number
          created_at?: string | null
          detected_emotion: string
          emotion_score: number
          id?: string
          session_id?: string | null
          timestamp: string
          topic?: string | null
          user_message: string
        }
        Update: {
          anon_id?: string
          bot_reply?: string
          conversation_turn?: number
          created_at?: string | null
          detected_emotion?: string
          emotion_score?: number
          id?: string
          session_id?: string | null
          timestamp?: string
          topic?: string | null
          user_message?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_interactions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_anon_id"
            columns: ["anon_id"]
            isOneToOne: false
            referencedRelation: "user_anonymization"
            referencedColumns: ["anon_id"]
          },
        ]
      }
      chat_knowledge_base: {
        Row: {
          answer: string
          category: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          keywords: string[] | null
          match_type: string | null
          priority: number | null
          question_pattern: string
          updated_at: string | null
          usage_count: number | null
        }
        Insert: {
          answer: string
          category?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          keywords?: string[] | null
          match_type?: string | null
          priority?: number | null
          question_pattern: string
          updated_at?: string | null
          usage_count?: number | null
        }
        Update: {
          answer?: string
          category?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          keywords?: string[] | null
          match_type?: string | null
          priority?: number | null
          question_pattern?: string
          updated_at?: string | null
          usage_count?: number | null
        }
        Relationships: []
      }
      chat_sessions: {
        Row: {
          anon_id: string
          created_at: string | null
          current_emotion: string | null
          id: string
          initial_emotion: string | null
          is_active: boolean | null
          last_activity: string | null
          message_count: number | null
          session_end: string | null
          session_start: string | null
          topics: Json | null
        }
        Insert: {
          anon_id: string
          created_at?: string | null
          current_emotion?: string | null
          id?: string
          initial_emotion?: string | null
          is_active?: boolean | null
          last_activity?: string | null
          message_count?: number | null
          session_end?: string | null
          session_start?: string | null
          topics?: Json | null
        }
        Update: {
          anon_id?: string
          created_at?: string | null
          current_emotion?: string | null
          id?: string
          initial_emotion?: string | null
          is_active?: boolean | null
          last_activity?: string | null
          message_count?: number | null
          session_end?: string | null
          session_start?: string | null
          topics?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_session_anon_id"
            columns: ["anon_id"]
            isOneToOne: false
            referencedRelation: "user_anonymization"
            referencedColumns: ["anon_id"]
          },
        ]
      }
      daily_summaries: {
        Row: {
          avg_message_length: number | null
          created_at: string | null
          dominant_emotion: string | null
          emotional_topics: string[] | null
          id: string
          message_count: number | null
          sentiment_score: number | null
          session_duration_minutes: number | null
          summary_date: string
          summary_text: string | null
          user_id: string | null
        }
        Insert: {
          avg_message_length?: number | null
          created_at?: string | null
          dominant_emotion?: string | null
          emotional_topics?: string[] | null
          id?: string
          message_count?: number | null
          sentiment_score?: number | null
          session_duration_minutes?: number | null
          summary_date: string
          summary_text?: string | null
          user_id?: string | null
        }
        Update: {
          avg_message_length?: number | null
          created_at?: string | null
          dominant_emotion?: string | null
          emotional_topics?: string[] | null
          id?: string
          message_count?: number | null
          sentiment_score?: number | null
          session_duration_minutes?: number | null
          summary_date?: string
          summary_text?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_summaries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      emotional_memory: {
        Row: {
          context: string
          expires_at: string | null
          id: string
          referenced_at: string | null
          timestamp: string | null
          topic: string
          user_id: string | null
        }
        Insert: {
          context: string
          expires_at?: string | null
          id?: string
          referenced_at?: string | null
          timestamp?: string | null
          topic: string
          user_id?: string | null
        }
        Update: {
          context?: string
          expires_at?: string | null
          id?: string
          referenced_at?: string | null
          timestamp?: string | null
          topic?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "emotional_memory_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_profiles: {
        Row: {
          created_at: string | null
          department: string | null
          email: string | null
          employee_id: string | null
          employee_number: number
          id: string
          metadata: Json | null
          name: string
          org_id: string | null
          position: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          department?: string | null
          email?: string | null
          employee_id?: string | null
          employee_number: number
          id?: string
          metadata?: Json | null
          name: string
          org_id?: string | null
          position?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          department?: string | null
          email?: string | null
          employee_id?: string | null
          employee_number?: number
          id?: string
          metadata?: Json | null
          name?: string
          org_id?: string | null
          position?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_profiles_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_profiles_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          Age: number | null
          Attrition: string | null
          BusinessTravel: string | null
          competency_gap_score: number | null
          DailyRate: number | null
          Department: string | null
          DistanceFromHome: number | null
          Education: number | null
          EducationField: string | null
          EmployeeCount: number | null
          EmployeeNumber: number
          EnvironmentSatisfaction: number | null
          first_name: string | null
          Gender: string | null
          HourlyRate: number | null
          id: string | null
          JobInvolvement: number | null
          JobLevel: number | null
          JobRole: string | null
          JobSatisfaction: number | null
          last_name: string | null
          MaritalStatus: string | null
          MonthlyIncome: number | null
          MonthlyRate: number | null
          NumCompaniesWorked: number | null
          org_id: string | null
          Over18: string | null
          OverTime: string | null
          PercentSalaryHike: number | null
          PerformanceRating: number | null
          potential_score: string | null
          promotion_readiness_flag: boolean | null
          RelationshipSatisfaction: number | null
          StandardHours: number | null
          status: string | null
          StockOptionLevel: number | null
          TotalWorkingYears: number | null
          TrainingTimesLastYear: number | null
          WorkLifeBalance: number | null
          YearsAtCompany: number | null
          YearsInCurrentRole: number | null
          YearsSinceLastPromotion: number | null
          YearsWithCurrManager: number | null
        }
        Insert: {
          Age?: number | null
          Attrition?: string | null
          BusinessTravel?: string | null
          competency_gap_score?: number | null
          DailyRate?: number | null
          Department?: string | null
          DistanceFromHome?: number | null
          Education?: number | null
          EducationField?: string | null
          EmployeeCount?: number | null
          EmployeeNumber: number
          EnvironmentSatisfaction?: number | null
          first_name?: string | null
          Gender?: string | null
          HourlyRate?: number | null
          id?: string | null
          JobInvolvement?: number | null
          JobLevel?: number | null
          JobRole?: string | null
          JobSatisfaction?: number | null
          last_name?: string | null
          MaritalStatus?: string | null
          MonthlyIncome?: number | null
          MonthlyRate?: number | null
          NumCompaniesWorked?: number | null
          org_id?: string | null
          Over18?: string | null
          OverTime?: string | null
          PercentSalaryHike?: number | null
          PerformanceRating?: number | null
          potential_score?: string | null
          promotion_readiness_flag?: boolean | null
          RelationshipSatisfaction?: number | null
          StandardHours?: number | null
          status?: string | null
          StockOptionLevel?: number | null
          TotalWorkingYears?: number | null
          TrainingTimesLastYear?: number | null
          WorkLifeBalance?: number | null
          YearsAtCompany?: number | null
          YearsInCurrentRole?: number | null
          YearsSinceLastPromotion?: number | null
          YearsWithCurrManager?: number | null
        }
        Update: {
          Age?: number | null
          Attrition?: string | null
          BusinessTravel?: string | null
          competency_gap_score?: number | null
          DailyRate?: number | null
          Department?: string | null
          DistanceFromHome?: number | null
          Education?: number | null
          EducationField?: string | null
          EmployeeCount?: number | null
          EmployeeNumber?: number
          EnvironmentSatisfaction?: number | null
          first_name?: string | null
          Gender?: string | null
          HourlyRate?: number | null
          id?: string | null
          JobInvolvement?: number | null
          JobLevel?: number | null
          JobRole?: string | null
          JobSatisfaction?: number | null
          last_name?: string | null
          MaritalStatus?: string | null
          MonthlyIncome?: number | null
          MonthlyRate?: number | null
          NumCompaniesWorked?: number | null
          org_id?: string | null
          Over18?: string | null
          OverTime?: string | null
          PercentSalaryHike?: number | null
          PerformanceRating?: number | null
          potential_score?: string | null
          promotion_readiness_flag?: boolean | null
          RelationshipSatisfaction?: number | null
          StandardHours?: number | null
          status?: string | null
          StockOptionLevel?: number | null
          TotalWorkingYears?: number | null
          TrainingTimesLastYear?: number | null
          WorkLifeBalance?: number | null
          YearsAtCompany?: number | null
          YearsInCurrentRole?: number | null
          YearsSinceLastPromotion?: number | null
          YearsWithCurrManager?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "employees_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      interventions: {
        Row: {
          assigned_to: string | null
          completed_at: string | null
          created_at: string | null
          days_active: number | null
          description: string | null
          detected_pattern: string | null
          employee_id: string | null
          id: string
          org_id: string | null
          pattern_type: string | null
          priority: string | null
          recommended_action: string | null
          status: string | null
          title: string | null
          type: string | null
          updated_at: string | null
          why_it_matters: string | null
        }
        Insert: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string | null
          days_active?: number | null
          description?: string | null
          detected_pattern?: string | null
          employee_id?: string | null
          id?: string
          org_id?: string | null
          pattern_type?: string | null
          priority?: string | null
          recommended_action?: string | null
          status?: string | null
          title?: string | null
          type?: string | null
          updated_at?: string | null
          why_it_matters?: string | null
        }
        Update: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string | null
          days_active?: number | null
          description?: string | null
          detected_pattern?: string | null
          employee_id?: string | null
          id?: string
          org_id?: string | null
          pattern_type?: string | null
          priority?: string | null
          recommended_action?: string | null
          status?: string | null
          title?: string | null
          type?: string | null
          updated_at?: string | null
          why_it_matters?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "interventions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_billing_summary: {
        Row: {
          id: string
          customer_id: string
          organization_id: string
          billing_cycle: string
          total_minutes: number
          usage_rate: number
          usage_fee: number
          platform_fee: number
          gst_rate: number
          gst_amount: number
          invoice_total: number
          zoho_invoice_id: string | null
          sync_status: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          customer_id: string
          organization_id: string
          billing_cycle: string
          total_minutes?: number
          usage_rate?: number
          usage_fee?: number
          platform_fee?: number
          gst_rate?: number
          gst_amount?: number
          invoice_total?: number
          zoho_invoice_id?: string | null
          sync_status?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          customer_id?: string
          organization_id?: string
          billing_cycle?: string
          total_minutes?: number
          usage_rate?: number
          usage_fee?: number
          platform_fee?: number
          gst_rate?: number
          gst_amount?: number
          invoice_total?: number
          zoho_invoice_id?: string | null
          sync_status?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      internal_cost_tracking: {
        Row: {
          id: string
          organization_id: string
          billing_cycle: string
          revenue: number
          stt_cost: number
          cloud_cost: number
          gross_profit: number
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          billing_cycle: string
          revenue?: number
          stt_cost?: number
          cloud_cost?: number
          gross_profit?: number
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          billing_cycle?: string
          revenue?: number
          stt_cost?: number
          cloud_cost?: number
          gross_profit?: number
          created_at?: string
        }
        Relationships: []
      }
      invoices: {
        Row: {
          amount: number | null
          created_at: string | null
          currency_code: string | null
          employee_count: number | null
          id: string
          invoice_date: string | null
          org_id: string | null
          pdf_url: string | null
          status: string | null
          subscription_id: string | null
        }
        Insert: {
          amount?: number | null
          created_at?: string | null
          currency_code?: string | null
          employee_count?: number | null
          id?: string
          invoice_date?: string | null
          org_id?: string | null
          pdf_url?: string | null
          status?: string | null
          subscription_id?: string | null
        }
        Update: {
          amount?: number | null
          created_at?: string | null
          currency_code?: string | null
          employee_count?: number | null
          id?: string
          invoice_date?: string | null
          org_id?: string | null
          pdf_url?: string | null
          status?: string | null
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "billing_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      job_roles: {
        Row: {
          role_id: number
          role_name: string
        }
        Insert: {
          role_id?: number
          role_name: string
        }
        Update: {
          role_id?: number
          role_name?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          id: string
          role: string
          session_id: string | null
          timestamp: string | null
          token_count: number | null
          user_id: string | null
        }
        Insert: {
          content: string
          id?: string
          role: string
          session_id?: string | null
          timestamp?: string | null
          token_count?: number | null
          user_id?: string | null
        }
        Update: {
          content?: string
          id?: string
          role?: string
          session_id?: string | null
          timestamp?: string | null
          token_count?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_settings: {
        Row: {
          cooldown_period: number | null
          id: string
          org_id: string | null
          playbook_long_commute: boolean | null
          playbook_low_performance: boolean | null
          playbook_low_satisfaction: boolean | null
          playbook_overwork_burnout: boolean | null
          playbook_promotion_overdue: boolean | null
          sensitivity_level: string | null
          updated_at: string | null
        }
        Insert: {
          cooldown_period?: number | null
          id?: string
          org_id?: string | null
          playbook_long_commute?: boolean | null
          playbook_low_performance?: boolean | null
          playbook_low_satisfaction?: boolean | null
          playbook_overwork_burnout?: boolean | null
          playbook_promotion_overdue?: boolean | null
          sensitivity_level?: string | null
          updated_at?: string | null
        }
        Update: {
          cooldown_period?: number | null
          id?: string
          org_id?: string | null
          playbook_long_commute?: boolean | null
          playbook_low_performance?: boolean | null
          playbook_low_satisfaction?: boolean | null
          playbook_overwork_burnout?: boolean | null
          playbook_promotion_overdue?: boolean | null
          sensitivity_level?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_settings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          country: string | null
          created_at: string | null
          id: string
          industry: string | null
          name: string
          size: string | null
        }
        Insert: {
          country?: string | null
          created_at?: string | null
          id?: string
          industry?: string | null
          name: string
          size?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string | null
          id?: string
          industry?: string | null
          name?: string
          size?: string | null
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          card_brand: string | null
          created_at: string | null
          expiry_month: number | null
          expiry_year: number | null
          id: string
          is_default: boolean | null
          last_four: string | null
          org_id: string | null
          stripe_payment_method_id: string | null
          type: string | null
        }
        Insert: {
          card_brand?: string | null
          created_at?: string | null
          expiry_month?: number | null
          expiry_year?: number | null
          id?: string
          is_default?: boolean | null
          last_four?: string | null
          org_id?: string | null
          stripe_payment_method_id?: string | null
          type?: string | null
        }
        Update: {
          card_brand?: string | null
          created_at?: string | null
          expiry_month?: number | null
          expiry_year?: number | null
          id?: string
          is_default?: boolean | null
          last_four?: string | null
          org_id?: string | null
          stripe_payment_method_id?: string | null
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_methods_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      security_definer_audit: {
        Row: {
          captured_at: string | null
          definition: string
          id: number
          object_name: string
          object_type: string
          schema_name: string
        }
        Insert: {
          captured_at?: string | null
          definition: string
          id?: number
          object_name: string
          object_type: string
          schema_name: string
        }
        Update: {
          captured_at?: string | null
          definition?: string
          id?: number
          object_name?: string
          object_type?: string
          schema_name?: string
        }
        Relationships: []
      }
      sentiment_responses: {
        Row: {
          category: string
          emoji: string
          id: string
          question_id: string
          question_text: string
          sentiment: string
          timestamp: string | null
          user_id: string | null
          week_number: number
          year: number
        }
        Insert: {
          category: string
          emoji: string
          id?: string
          question_id: string
          question_text: string
          sentiment: string
          timestamp?: string | null
          user_id?: string | null
          week_number: number
          year: number
        }
        Update: {
          category?: string
          emoji?: string
          id?: string
          question_id?: string
          question_text?: string
          sentiment?: string
          timestamp?: string | null
          user_id?: string | null
          week_number?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "sentiment_responses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      session_bookings: {
        Row: {
          contact_info: Json | null
          created_at: string | null
          id: string
          message: string | null
          preferred_date: string | null
          preferred_time: string | null
          session_type: string | null
          status: string | null
          user_id: string | null
        }
        Insert: {
          contact_info?: Json | null
          created_at?: string | null
          id?: string
          message?: string | null
          preferred_date?: string | null
          preferred_time?: string | null
          session_type?: string | null
          status?: string | null
          user_id?: string | null
        }
        Update: {
          contact_info?: Json | null
          created_at?: string | null
          id?: string
          message?: string | null
          preferred_date?: string | null
          preferred_time?: string | null
          session_type?: string | null
          status?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          contact_info: Json | null
          context: Json | null
          created_at: string | null
          id: string
          message: string | null
          org_id: string | null
          status: string | null
          type: string | null
          user_id: string | null
        }
        Insert: {
          contact_info?: Json | null
          context?: Json | null
          created_at?: string | null
          id?: string
          message?: string | null
          org_id?: string | null
          status?: string | null
          type?: string | null
          user_id?: string | null
        }
        Update: {
          contact_info?: Json | null
          context?: Json | null
          created_at?: string | null
          id?: string
          message?: string | null
          org_id?: string | null
          status?: string | null
          type?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      target_competencies: {
        Row: {
          competency_name: string
          required_level: number
          role_id: number | null
          target_id: number
          user_id: string | null
        }
        Insert: {
          competency_name: string
          required_level: number
          role_id?: number | null
          target_id?: number
          user_id?: string | null
        }
        Update: {
          competency_name?: string
          required_level?: number
          role_id?: number | null
          target_id?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "target_competencies_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "job_roles"
            referencedColumns: ["role_id"]
          },
        ]
      }
      user_anonymization: {
        Row: {
          anon_id: string
          created_at: string | null
          email: string
          id: string
        }
        Insert: {
          anon_id: string
          created_at?: string | null
          email: string
          id?: string
        }
        Update: {
          anon_id?: string
          created_at?: string | null
          email?: string
          id?: string
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          company_name: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          role: string | null
          updated_at: string
        }
        Insert: {
          company_name?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          role?: string | null
          updated_at?: string
        }
        Update: {
          company_name?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          role?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          org_id: string | null
          permissions: Json | null
          role: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          org_id?: string | null
          permissions?: Json | null
          role: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          org_id?: string | null
          permissions?: Json | null
          role?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          created_at: string | null
          display_name: string | null
          email: string
          first_message_at: string | null
          id: string
          last_visit: string | null
          total_messages: number | null
          total_sessions: number | null
        }
        Insert: {
          created_at?: string | null
          display_name?: string | null
          email: string
          first_message_at?: string | null
          id?: string
          last_visit?: string | null
          total_messages?: number | null
          total_sessions?: number | null
        }
        Update: {
          created_at?: string | null
          display_name?: string | null
          email?: string
          first_message_at?: string | null
          id?: string
          last_visit?: string | null
          total_messages?: number | null
          total_sessions?: number | null
        }
        Relationships: []
      }
      usage_logs: {
        Row: {
          id: string
          customer_id: string
          organization_id: string
          session_id: string
          processed_minutes: number
          provider_used: string
          routing_quality_score: number | null
          processing_timestamp: string
          billing_cycle: string
          created_at: string
        }
        Insert: {
          id?: string
          customer_id: string
          organization_id: string
          session_id: string
          processed_minutes: number
          provider_used: string
          routing_quality_score?: number | null
          processing_timestamp?: string
          billing_cycle: string
          created_at?: string
        }
        Update: {
          id?: string
          customer_id?: string
          organization_id?: string
          session_id?: string
          processed_minutes?: number
          provider_used?: string
          routing_quality_score?: number | null
          processing_timestamp?: string
          billing_cycle?: string
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      nine_box_grid_all: {
        Row: {
          competency_gap_score: number | null
          EmployeeNumber: number | null
          JobRole: string | null
          MonthlyIncome: number | null
          PerformanceRating: number | null
          potential_score: string | null
          promotion_readiness_flag: boolean | null
        }
        Insert: {
          competency_gap_score?: number | null
          EmployeeNumber?: number | null
          JobRole?: string | null
          MonthlyIncome?: number | null
          PerformanceRating?: number | null
          potential_score?: string | null
          promotion_readiness_flag?: boolean | null
        }
        Update: {
          competency_gap_score?: number | null
          EmployeeNumber?: number | null
          JobRole?: string | null
          MonthlyIncome?: number | null
          PerformanceRating?: number | null
          potential_score?: string | null
          promotion_readiness_flag?: boolean | null
        }
        Relationships: []
      }
      nine_box_grid_data: {
        Row: {
          competency_gap_score: number | null
          EmployeeNumber: number | null
          JobRole: string | null
          MonthlyIncome: number | null
          PerformanceRating: number | null
          potential_score: string | null
          promotion_readiness_flag: boolean | null
        }
        Relationships: []
      }
      nine_box_grid_data_v2: {
        Row: {
          competency_gap_score: number | null
          EmployeeNumber: number | null
          JobRole: string | null
          MonthlyIncome: number | null
          PerformanceRating: number | null
          potential_score: string | null
          promotion_readiness_flag: boolean | null
        }
        Relationships: []
      }
    }
    Functions: {
      _sd_get_nine_box_grid_all: {
        Args: never
        Returns: {
          competency_gap_score: number | null
          EmployeeNumber: number | null
          JobRole: string | null
          MonthlyIncome: number | null
          PerformanceRating: number | null
          potential_score: string | null
          promotion_readiness_flag: boolean | null
        }[]
        SetofOptions: {
          from: "*"
          to: "nine_box_grid_all"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      calculate_competency_gap: {
        Args: { employee_id: number }
        Returns: number
      }
      check_promotion_readiness: {
        Args: { employee_id: number }
        Returns: boolean
      }
      cleanup_expired_memories: { Args: never; Returns: undefined }
      close_inactive_sessions: { Args: never; Returns: number }
      get_conversation_context: {
        Args: { p_message_limit?: number; p_session_id: string }
        Returns: Json
      }
      get_emotion_summary: {
        Args: { end_date: string; start_date: string }
        Returns: {
          avg_score: number
          count: number
          emotion: string
        }[]
      }
      get_nine_box_grid_all: {
        Args: never
        Returns: {
          competency_gap_score: number | null
          EmployeeNumber: number | null
          JobRole: string | null
          MonthlyIncome: number | null
          PerformanceRating: number | null
          potential_score: string | null
          promotion_readiness_flag: boolean | null
        }[]
        SetofOptions: {
          from: "*"
          to: "nine_box_grid_all"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_or_create_session: { Args: { p_anon_id: string }; Returns: string }
      get_user_activity: {
        Args: { end_date: string; start_date: string }
        Returns: {
          anon_id: string
          latest_emotion: string
          latest_interaction: string
          message_count: number
        }[]
      }
      get_user_org_id: { Args: { user_uuid: string }; Returns: string }
    }
    Enums: {
      [_ in never]: never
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
