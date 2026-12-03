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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admin_actions: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          details: NonNullable<Json>
          id: number
          target_id: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          target_id?: string | null
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_actions_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_releases: {
        Row: {
          apk_url: string
          created_at: string
          min_supported_code: number
          notes: string | null
          version_code: number
          version_name: string
        }
        ComputedFields: never
        Insert: {
          apk_url: string
          created_at?: string
          min_supported_code?: number
          notes?: string | null
          version_code: number
          version_name: string
        }
        Update: {
          apk_url?: string
          created_at?: string
          min_supported_code?: number
          notes?: string | null
          version_code?: number
          version_name?: string
        }
        Relationships: []
      }
      campaign_assignments: {
        Row: {
          campaign_id: string
          completed_at: string | null
          consecutive_missed_days: number
          days_completed: number
          device_id: string
          dropped_at: string | null
          id: string
          install_verified_at: string | null
          is_buffer: boolean
          joined_at: string
          last_active_date: string | null
          reward_amount: number
          reward_per_day: number
          status: Database["public"]["Enums"]["assignment_status"]
          tester_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          completed_at?: string | null
          consecutive_missed_days?: number
          days_completed?: number
          device_id: string
          dropped_at?: string | null
          id?: string
          install_verified_at?: string | null
          is_buffer?: boolean
          joined_at?: string
          last_active_date?: string | null
          reward_amount?: number
          reward_per_day: number
          status?: Database["public"]["Enums"]["assignment_status"]
          tester_id: string
        }
        Update: {
          campaign_id?: string
          completed_at?: string | null
          consecutive_missed_days?: number
          days_completed?: number
          device_id?: string
          dropped_at?: string | null
          id?: string
          install_verified_at?: string | null
          is_buffer?: boolean
          joined_at?: string
          last_active_date?: string | null
          reward_amount?: number
          reward_per_day?: number
          status?: Database["public"]["Enums"]["assignment_status"]
          tester_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_assignments_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "test_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_assignments_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "tester_devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_assignments_tester_id_fkey"
            columns: ["tester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_reports: {
        Row: {
          answers_en: Json | null
          answers_tr: Json | null
          campaign_id: string
          created_at: string
          error: string | null
          generated_at: string | null
          pdf_path: string | null
          stats: Json | null
          status: string
        }
        ComputedFields: never
        Insert: {
          answers_en?: Json | null
          answers_tr?: Json | null
          campaign_id: string
          created_at?: string
          error?: string | null
          generated_at?: string | null
          pdf_path?: string | null
          stats?: Json | null
          status?: string
        }
        Update: {
          answers_en?: Json | null
          answers_tr?: Json | null
          campaign_id?: string
          created_at?: string
          error?: string | null
          generated_at?: string | null
          pdf_path?: string | null
          stats?: Json | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_reports_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: true
            referencedRelation: "test_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_checkins: {
        Row: {
          assignment_id: string
          checkin_date: string
          created_at: string
          day_number: number
          foreground_seconds: number
          id: string
          is_approved_by_publisher: boolean
          is_duplicate_review: boolean
          met_target: boolean
          micro_question_answer: string | null
          rejection_reason: string | null
          review_similarity: number
          review_text: string
          reviewed_at: string | null
          risk_flags: NonNullable<Json>
          screenshot_path: string
          screenshot_phash: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          checkin_date: string
          created_at?: string
          day_number: number
          foreground_seconds: number
          id?: string
          is_approved_by_publisher?: boolean
          is_duplicate_review?: boolean
          met_target: boolean
          micro_question_answer?: string | null
          rejection_reason?: string | null
          review_similarity?: number
          review_text: string
          reviewed_at?: string | null
          risk_flags?: NonNullable<Json>
          screenshot_path: string
          screenshot_phash: string
        }
        Update: {
          assignment_id?: string
          checkin_date?: string
          created_at?: string
          day_number?: number
          foreground_seconds?: number
          id?: string
          is_approved_by_publisher?: boolean
          is_duplicate_review?: boolean
          met_target?: boolean
          micro_question_answer?: string | null
          rejection_reason?: string | null
          review_similarity?: number
          review_text?: string
          reviewed_at?: string | null
          risk_flags?: NonNullable<Json>
          screenshot_path?: string
          screenshot_phash?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_checkins_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "campaign_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      package_tiers: {
        Row: {
          display_name: string
          duration_days: number
          is_active: boolean
          price_try: number
          price_usd: number
          required_days: number
          required_testers: number
          reward_per_day_try: number
          reward_per_day_usd: number
          tier: Database["public"]["Enums"]["package_tier"]
          total_testers: number
        }
        ComputedFields: never
        Insert: {
          display_name: string
          duration_days: number
          is_active?: boolean
          price_try: number
          price_usd: number
          required_days?: number
          required_testers?: number
          reward_per_day_try: number
          reward_per_day_usd: number
          tier: Database["public"]["Enums"]["package_tier"]
          total_testers: number
        }
        Update: {
          display_name?: string
          duration_days?: number
          is_active?: boolean
          price_try?: number
          price_usd?: number
          required_days?: number
          required_testers?: number
          reward_per_day_try?: number
          reward_per_day_usd?: number
          tier?: Database["public"]["Enums"]["package_tier"]
          total_testers?: number
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          campaign_id: string
          created_at: string
          currency: Database["public"]["Enums"]["currency_code"]
          id: string
          provider: string
          provider_ref: string | null
          publisher_id: string
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          campaign_id: string
          created_at?: string
          currency: Database["public"]["Enums"]["currency_code"]
          id?: string
          provider: string
          provider_ref?: string | null
          publisher_id: string
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Update: {
          amount?: number
          campaign_id?: string
          created_at?: string
          currency?: Database["public"]["Enums"]["currency_code"]
          id?: string
          provider?: string
          provider_ref?: string | null
          publisher_id?: string
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "test_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_publisher_id_fkey"
            columns: ["publisher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_requests: {
        Row: {
          account_holder: string
          amount: number
          created_at: string
          currency: Database["public"]["Enums"]["currency_code"]
          iban_or_account: string
          id: string
          processed_at: string | null
          processed_by: string | null
          rejection_reason: string | null
          status: Database["public"]["Enums"]["payout_status"]
          tester_id: string
        }
        ComputedFields: never
        Insert: {
          account_holder: string
          amount: number
          created_at?: string
          currency: Database["public"]["Enums"]["currency_code"]
          iban_or_account: string
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["payout_status"]
          tester_id: string
        }
        Update: {
          account_holder?: string
          amount?: number
          created_at?: string
          currency?: Database["public"]["Enums"]["currency_code"]
          iban_or_account?: string
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["payout_status"]
          tester_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payout_requests_processed_by_fkey"
            columns: ["processed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_requests_tester_id_fkey"
            columns: ["tester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          company_name: string | null
          country_code: string | null
          created_at: string
          credit_balance: number
          email: string
          full_name: string | null
          id: string
          kvkk_consent_at: string | null
          play_store_gmail: string | null
          preferred_currency: Database["public"]["Enums"]["currency_code"]
          role: Database["public"]["Enums"]["user_role"]
          suspended_at: string | null
          suspended_reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_name?: string | null
          country_code?: string | null
          created_at?: string
          credit_balance?: number
          email: string
          full_name?: string | null
          id: string
          kvkk_consent_at?: string | null
          play_store_gmail?: string | null
          preferred_currency?: Database["public"]["Enums"]["currency_code"]
          role?: Database["public"]["Enums"]["user_role"]
          suspended_at?: string | null
          suspended_reason?: string | null
          updated_at?: string
        }
        Update: {
          company_name?: string | null
          country_code?: string | null
          created_at?: string
          credit_balance?: number
          email?: string
          full_name?: string | null
          id?: string
          kvkk_consent_at?: string | null
          play_store_gmail?: string | null
          preferred_currency?: Database["public"]["Enums"]["currency_code"]
          role?: Database["public"]["Enums"]["user_role"]
          suspended_at?: string | null
          suspended_reason?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      retest_requests: {
        Row: {
          admin_note: string | null
          campaign_id: string
          created_at: string
          decided_at: string | null
          evidence_path: string | null
          id: string
          new_campaign_id: string | null
          publisher_id: string
          reason: string
          status: Database["public"]["Enums"]["request_status"]
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          campaign_id: string
          created_at?: string
          decided_at?: string | null
          evidence_path?: string | null
          id?: string
          new_campaign_id?: string | null
          publisher_id: string
          reason: string
          status?: Database["public"]["Enums"]["request_status"]
        }
        Update: {
          admin_note?: string | null
          campaign_id?: string
          created_at?: string
          decided_at?: string | null
          evidence_path?: string | null
          id?: string
          new_campaign_id?: string | null
          publisher_id?: string
          reason?: string
          status?: Database["public"]["Enums"]["request_status"]
        }
        Relationships: [
          {
            foreignKeyName: "retest_requests_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: true
            referencedRelation: "test_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retest_requests_new_campaign_id_fkey"
            columns: ["new_campaign_id"]
            isOneToOne: false
            referencedRelation: "test_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retest_requests_publisher_id_fkey"
            columns: ["publisher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      test_campaigns: {
        Row: {
          app_name: string
          buffer_testers: number | null
          completed_at: string | null
          created_at: string
          currency: Database["public"]["Enums"]["currency_code"]
          daily_min_seconds: number
          description: string | null
          duration_days: number
          end_date: string | null
          id: string
          is_retest: boolean
          micro_questions: NonNullable<Json>
          opt_in_android_url: string | null
          opt_in_web_url: string | null
          package_name: string
          package_tier: Database["public"]["Enums"]["package_tier"]
          paid_with_credit: boolean
          parent_campaign_id: string | null
          price_amount: number
          publisher_id: string
          recruiting_started_at: string | null
          required_days: number
          required_testers: number
          reward_per_day: number
          start_date: string | null
          status: Database["public"]["Enums"]["campaign_status"]
          testing_instructions: string | null
          total_testers: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          app_name: string
          buffer_testers?: never
          completed_at?: string | null
          created_at?: string
          currency: Database["public"]["Enums"]["currency_code"]
          daily_min_seconds?: number
          description?: string | null
          duration_days: number
          end_date?: string | null
          id?: string
          is_retest?: boolean
          micro_questions?: NonNullable<Json>
          opt_in_android_url?: string | null
          opt_in_web_url?: string | null
          package_name: string
          package_tier: Database["public"]["Enums"]["package_tier"]
          paid_with_credit?: boolean
          parent_campaign_id?: string | null
          price_amount: number
          publisher_id: string
          recruiting_started_at?: string | null
          required_days: number
          required_testers: number
          reward_per_day: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["campaign_status"]
          testing_instructions?: string | null
          total_testers: number
          updated_at?: string
        }
        Update: {
          app_name?: string
          buffer_testers?: never
          completed_at?: string | null
          created_at?: string
          currency?: Database["public"]["Enums"]["currency_code"]
          daily_min_seconds?: number
          description?: string | null
          duration_days?: number
          end_date?: string | null
          id?: string
          is_retest?: boolean
          micro_questions?: NonNullable<Json>
          opt_in_android_url?: string | null
          opt_in_web_url?: string | null
          package_name?: string
          package_tier?: Database["public"]["Enums"]["package_tier"]
          paid_with_credit?: boolean
          parent_campaign_id?: string | null
          price_amount?: number
          publisher_id?: string
          recruiting_started_at?: string | null
          required_days?: number
          required_testers?: number
          reward_per_day?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["campaign_status"]
          testing_instructions?: string | null
          total_testers?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_campaigns_parent_campaign_id_fkey"
            columns: ["parent_campaign_id"]
            isOneToOne: false
            referencedRelation: "test_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_campaigns_publisher_id_fkey"
            columns: ["publisher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tester_devices: {
        Row: {
          android_version: string
          brand: string
          cpu_abi: string
          created_at: string
          device_uuid: string
          id: string
          is_active: boolean
          is_rooted: boolean
          is_verified_physical: boolean
          last_seen_at: string
          model: string
          risk_flags: NonNullable<Json>
          screen_resolution: string
          sdk_int: number
          sensor_check_passed: boolean
          tester_id: string
        }
        ComputedFields: never
        Insert: {
          android_version: string
          brand: string
          cpu_abi: string
          created_at?: string
          device_uuid: string
          id?: string
          is_active?: boolean
          is_rooted?: boolean
          is_verified_physical?: boolean
          last_seen_at?: string
          model: string
          risk_flags?: NonNullable<Json>
          screen_resolution: string
          sdk_int: number
          sensor_check_passed?: boolean
          tester_id: string
        }
        Update: {
          android_version?: string
          brand?: string
          cpu_abi?: string
          created_at?: string
          device_uuid?: string
          id?: string
          is_active?: boolean
          is_rooted?: boolean
          is_verified_physical?: boolean
          last_seen_at?: string
          model?: string
          risk_flags?: NonNullable<Json>
          screen_resolution?: string
          sdk_int?: number
          sensor_check_passed?: boolean
          tester_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tester_devices_tester_id_fkey"
            columns: ["tester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tester_reputation: {
        Row: {
          badge_label: string
          barter_credits_granted: number
          current_streak: number
          last_checkin_date: string | null
          longest_streak: number
          penalty_points: number
          star_rating: number
          tester_id: string
          total_approved_reviews: number
          total_days_logged: number
          total_days_target_met: number
          total_minutes_spent: number
          total_reviews: number
          total_tests_completed: number
          total_tests_joined: number
          trust_score: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          badge_label?: string
          barter_credits_granted?: number
          current_streak?: number
          last_checkin_date?: string | null
          longest_streak?: number
          penalty_points?: number
          star_rating?: number
          tester_id: string
          total_approved_reviews?: number
          total_days_logged?: number
          total_days_target_met?: number
          total_minutes_spent?: number
          total_reviews?: number
          total_tests_completed?: number
          total_tests_joined?: number
          trust_score?: number
          updated_at?: string
        }
        Update: {
          badge_label?: string
          barter_credits_granted?: number
          current_streak?: number
          last_checkin_date?: string | null
          longest_streak?: number
          penalty_points?: number
          star_rating?: number
          tester_id?: string
          total_approved_reviews?: number
          total_days_logged?: number
          total_days_target_met?: number
          total_minutes_spent?: number
          total_reviews?: number
          total_tests_completed?: number
          total_tests_joined?: number
          trust_score?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tester_reputation_tester_id_fkey"
            columns: ["tester_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_transactions: {
        Row: {
          amount: number
          assignment_id: string | null
          bucket: Database["public"]["Enums"]["wallet_bucket"]
          created_at: string
          currency: Database["public"]["Enums"]["currency_code"]
          entry_type: Database["public"]["Enums"]["ledger_type"]
          id: number
          note: string | null
          payout_id: string | null
          tester_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          assignment_id?: string | null
          bucket: Database["public"]["Enums"]["wallet_bucket"]
          created_at?: string
          currency: Database["public"]["Enums"]["currency_code"]
          entry_type: Database["public"]["Enums"]["ledger_type"]
          id?: never
          note?: string | null
          payout_id?: string | null
          tester_id: string
        }
        Update: {
          amount?: number
          assignment_id?: string | null
          bucket?: Database["public"]["Enums"]["wallet_bucket"]
          created_at?: string
          currency?: Database["public"]["Enums"]["currency_code"]
          entry_type?: Database["public"]["Enums"]["ledger_type"]
          id?: never
          note?: string | null
          payout_id?: string | null
          tester_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_tester_id_fkey"
            columns: ["tester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          available: number
          currency: Database["public"]["Enums"]["currency_code"]
          pending: number
          tester_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available?: number
          currency: Database["public"]["Enums"]["currency_code"]
          pending?: number
          tester_id: string
          updated_at?: string
        }
        Update: {
          available?: number
          currency?: Database["public"]["Enums"]["currency_code"]
          pending?: number
          tester_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallets_tester_id_fkey"
            columns: ["tester_id"]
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
      _assert_campaign_owner: {
        Args: { p_campaign: string }
        Returns: undefined
      }
      _drop_assignment: {
        Args: { p_assignment: string; p_reason: string }
        Returns: undefined
      }
      _log_admin: {
        Args: {
          p_action: string
          p_details?: Json
          p_target: string
          p_type: string
        }
        Returns: undefined
      }
      _wallet_move: {
        Args: {
          p_amount: number
          p_assignment?: string
          p_bucket: Database["public"]["Enums"]["wallet_bucket"]
          p_currency: Database["public"]["Enums"]["currency_code"]
          p_note?: string
          p_payout?: string
          p_tester: string
          p_type: Database["public"]["Enums"]["ledger_type"]
        }
        Returns: undefined
      }
      admin_activity: {
        Args: { p_kind?: string; p_limit?: number; p_user?: string }
        Returns: {
          actor_id: string
          actor_name: string
          amount: number
          at: string
          currency: string
          kind: string
          ref_id: string
          ref_type: string
          summary: string
        }[]
      }
      admin_add_note: {
        Args: { p_note: string; p_user: string }
        Returns: undefined
      }
      admin_mark_campaign_paid: {
        Args: { p_campaign: string; p_reference?: string }
        Returns: {
          app_name: string
          buffer_testers: number | null
          completed_at: string | null
          created_at: string
          currency: Database["public"]["Enums"]["currency_code"]
          daily_min_seconds: number
          description: string | null
          duration_days: number
          end_date: string | null
          id: string
          is_retest: boolean
          micro_questions: NonNullable<Json>
          opt_in_android_url: string | null
          opt_in_web_url: string | null
          package_name: string
          package_tier: Database["public"]["Enums"]["package_tier"]
          paid_with_credit: boolean
          parent_campaign_id: string | null
          price_amount: number
          publisher_id: string
          recruiting_started_at: string | null
          required_days: number
          required_testers: number
          reward_per_day: number
          start_date: string | null
          status: Database["public"]["Enums"]["campaign_status"]
          testing_instructions: string | null
          total_testers: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "test_campaigns"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_members: {
        Args: {
          p_limit?: number
          p_role?: Database["public"]["Enums"]["user_role"]
          p_search?: string
          p_status?: string
        }
        Returns: {
          badge_label: string
          campaigns_published: number
          checkins: number
          country_code: string
          created_at: string
          credit_balance: number
          device_count: number
          email: string
          full_name: string
          id: string
          last_checkin: string
          paid_try: number
          paid_usd: number
          play_store_gmail: string
          risky_device: boolean
          role: Database["public"]["Enums"]["user_role"]
          star_rating: number
          suspended_at: string
          tests_active: number
          tests_completed: number
          tests_dropped: number
          tests_joined: number
          trust_score: number
          try_available: number
          try_pending: number
          usd_available: number
          usd_pending: number
        }[]
      }
      admin_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_set_role: {
        Args: {
          p_role: Database["public"]["Enums"]["user_role"]
          p_user: string
        }
        Returns: {
          company_name: string | null
          country_code: string | null
          created_at: string
          credit_balance: number
          email: string
          full_name: string | null
          id: string
          kvkk_consent_at: string | null
          play_store_gmail: string | null
          preferred_currency: Database["public"]["Enums"]["currency_code"]
          role: Database["public"]["Enums"]["user_role"]
          suspended_at: string | null
          suspended_reason: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_suspended: {
        Args: { p_reason?: string; p_suspended: boolean; p_user: string }
        Returns: {
          company_name: string | null
          country_code: string | null
          created_at: string
          credit_balance: number
          email: string
          full_name: string | null
          id: string
          kvkk_consent_at: string | null
          play_store_gmail: string | null
          preferred_currency: Database["public"]["Enums"]["currency_code"]
          role: Database["public"]["Enums"]["user_role"]
          suspended_at: string | null
          suspended_reason: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      app_today: { Args: Record<PropertyKey, never>; Returns: string }
      badge_for_score: {
        Args: { p_score: number }
        Returns: Record<string, unknown>
      }
      bonus_rate_for_stars: { Args: { p_stars: number }; Returns: number }
      can_view_assignment: { Args: { p_assignment: string }; Returns: boolean }
      complete_campaign: {
        Args: { p_campaign: string }
        Returns: {
          app_name: string
          buffer_testers: number | null
          completed_at: string | null
          created_at: string
          currency: Database["public"]["Enums"]["currency_code"]
          daily_min_seconds: number
          description: string | null
          duration_days: number
          end_date: string | null
          id: string
          is_retest: boolean
          micro_questions: NonNullable<Json>
          opt_in_android_url: string | null
          opt_in_web_url: string | null
          package_name: string
          package_tier: Database["public"]["Enums"]["package_tier"]
          paid_with_credit: boolean
          parent_campaign_id: string | null
          price_amount: number
          publisher_id: string
          recruiting_started_at: string | null
          required_days: number
          required_testers: number
          reward_per_day: number
          start_date: string | null
          status: Database["public"]["Enums"]["campaign_status"]
          testing_instructions: string | null
          total_testers: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "test_campaigns"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_install: { Args: { p_assignment: string }; Returns: undefined }
      create_campaign: {
        Args: {
          p_app_name: string
          p_currency?: Database["public"]["Enums"]["currency_code"]
          p_description?: string
          p_micro_questions?: Json
          p_opt_in_android_url?: string
          p_opt_in_web_url?: string
          p_package_name: string
          p_testing_instructions?: string
          p_tier: Database["public"]["Enums"]["package_tier"]
          p_use_credit?: boolean
        }
        Returns: {
          app_name: string
          buffer_testers: number | null
          completed_at: string | null
          created_at: string
          currency: Database["public"]["Enums"]["currency_code"]
          daily_min_seconds: number
          description: string | null
          duration_days: number
          end_date: string | null
          id: string
          is_retest: boolean
          micro_questions: NonNullable<Json>
          opt_in_android_url: string | null
          opt_in_web_url: string | null
          package_name: string
          package_tier: Database["public"]["Enums"]["package_tier"]
          paid_with_credit: boolean
          parent_campaign_id: string | null
          price_amount: number
          publisher_id: string
          recruiting_started_at: string | null
          required_days: number
          required_testers: number
          reward_per_day: number
          start_date: string | null
          status: Database["public"]["Enums"]["campaign_status"]
          testing_instructions: string | null
          total_testers: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "test_campaigns"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      decide_retest: {
        Args: { p_approve: boolean; p_note?: string; p_request: string }
        Returns: {
          admin_note: string | null
          campaign_id: string
          created_at: string
          decided_at: string | null
          evidence_path: string | null
          id: string
          new_campaign_id: string | null
          publisher_id: string
          reason: string
          status: Database["public"]["Enums"]["request_status"]
        }
        SetofOptions: {
          from: "*"
          to: "retest_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_campaign_heatmap: {
        Args: { p_campaign: string }
        Returns: {
          assignment_id: string
          day_number: number
          foreground_seconds: number
          is_approved: boolean
          met_target: boolean
        }[]
      }
      get_campaign_tester_emails: {
        Args: { p_campaign: string }
        Returns: {
          is_buffer: boolean
          play_store_gmail: string
          status: Database["public"]["Enums"]["assignment_status"]
        }[]
      }
      get_campaign_testers: {
        Args: { p_campaign: string }
        Returns: {
          android_version: string
          assignment_id: string
          badge_label: string
          days_completed: number
          device_brand: string
          device_model: string
          display_name: string
          install_verified: boolean
          is_buffer: boolean
          last_active_date: string
          star_rating: number
          status: Database["public"]["Enums"]["assignment_status"]
        }[]
      }
      hamming_hex64: { Args: { a: string; b: string }; Returns: number }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_campaign_participant: {
        Args: { p_campaign: string }
        Returns: boolean
      }
      is_campaign_publisher: { Args: { p_campaign: string }; Returns: boolean }
      join_campaign: {
        Args: { p_campaign: string; p_device: string }
        Returns: {
          campaign_id: string
          completed_at: string | null
          consecutive_missed_days: number
          days_completed: number
          device_id: string
          dropped_at: string | null
          id: string
          install_verified_at: string | null
          is_buffer: boolean
          joined_at: string
          last_active_date: string | null
          reward_amount: number
          reward_per_day: number
          status: Database["public"]["Enums"]["assignment_status"]
          tester_id: string
        }
        SetofOptions: {
          from: "*"
          to: "campaign_assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      leave_campaign: { Args: { p_assignment: string }; Returns: undefined }
      list_open_campaigns: {
        Args: Record<PropertyKey, never>
        Returns: {
          app_name: string
          currency: Database["public"]["Enums"]["currency_code"]
          daily_min_seconds: number
          description: string
          duration_days: number
          id: string
          package_tier: Database["public"]["Enums"]["package_tier"]
          reward_per_day: number
          slots_left: number
          total_testers: number
        }[]
      }
      mark_campaign_paid: {
        Args: {
          p_amount: number
          p_campaign: string
          p_currency: Database["public"]["Enums"]["currency_code"]
          p_provider: string
          p_provider_ref: string
        }
        Returns: {
          app_name: string
          buffer_testers: number | null
          completed_at: string | null
          created_at: string
          currency: Database["public"]["Enums"]["currency_code"]
          daily_min_seconds: number
          description: string | null
          duration_days: number
          end_date: string | null
          id: string
          is_retest: boolean
          micro_questions: NonNullable<Json>
          opt_in_android_url: string | null
          opt_in_web_url: string | null
          package_name: string
          package_tier: Database["public"]["Enums"]["package_tier"]
          paid_with_credit: boolean
          parent_campaign_id: string | null
          price_amount: number
          publisher_id: string
          recruiting_started_at: string | null
          required_days: number
          required_testers: number
          reward_per_day: number
          start_date: string | null
          status: Database["public"]["Enums"]["campaign_status"]
          testing_instructions: string | null
          total_testers: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "test_campaigns"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      mask_name: { Args: { p_name: string }; Returns: string }
      process_daily_rollover: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      process_payout: {
        Args: { p_paid: boolean; p_payout: string; p_reason?: string }
        Returns: {
          account_holder: string
          amount: number
          created_at: string
          currency: Database["public"]["Enums"]["currency_code"]
          iban_or_account: string
          id: string
          processed_at: string | null
          processed_by: string | null
          rejection_reason: string | null
          status: Database["public"]["Enums"]["payout_status"]
          tester_id: string
        }
        SetofOptions: {
          from: "*"
          to: "payout_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      recalculate_trust_score: { Args: { p_tester: string }; Returns: number }
      record_checkin: {
        Args: {
          p_assignment: string
          p_foreground_seconds: number
          p_micro_question_answer?: string
          p_review_text: string
          p_screenshot_path: string
          p_screenshot_phash: string
        }
        Returns: {
          assignment_id: string
          checkin_date: string
          created_at: string
          day_number: number
          foreground_seconds: number
          id: string
          is_approved_by_publisher: boolean
          is_duplicate_review: boolean
          met_target: boolean
          micro_question_answer: string | null
          rejection_reason: string | null
          review_similarity: number
          review_text: string
          reviewed_at: string | null
          risk_flags: NonNullable<Json>
          screenshot_path: string
          screenshot_phash: string
        }
        SetofOptions: {
          from: "*"
          to: "daily_checkins"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_device: {
        Args: {
          p_android_version: string
          p_brand: string
          p_cpu_abi: string
          p_device_uuid: string
          p_is_emulator: boolean
          p_is_rooted: boolean
          p_model: string
          p_risk_flags?: Json
          p_screen_resolution: string
          p_sdk_int: number
          p_sensor_check_passed: boolean
        }
        Returns: {
          android_version: string
          brand: string
          cpu_abi: string
          created_at: string
          device_uuid: string
          id: string
          is_active: boolean
          is_rooted: boolean
          is_verified_physical: boolean
          last_seen_at: string
          model: string
          risk_flags: NonNullable<Json>
          screen_resolution: string
          sdk_int: number
          sensor_check_passed: boolean
          tester_id: string
        }
        SetofOptions: {
          from: "*"
          to: "tester_devices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      request_payout: {
        Args: {
          p_account_holder: string
          p_amount: number
          p_currency: Database["public"]["Enums"]["currency_code"]
          p_iban_or_account: string
        }
        Returns: {
          account_holder: string
          amount: number
          created_at: string
          currency: Database["public"]["Enums"]["currency_code"]
          iban_or_account: string
          id: string
          processed_at: string | null
          processed_by: string | null
          rejection_reason: string | null
          status: Database["public"]["Enums"]["payout_status"]
          tester_id: string
        }
        SetofOptions: {
          from: "*"
          to: "payout_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      request_retest: {
        Args: { p_campaign: string; p_evidence_path?: string; p_reason: string }
        Returns: {
          admin_note: string | null
          campaign_id: string
          created_at: string
          decided_at: string | null
          evidence_path: string | null
          id: string
          new_campaign_id: string | null
          publisher_id: string
          reason: string
          status: Database["public"]["Enums"]["request_status"]
        }
        SetofOptions: {
          from: "*"
          to: "retest_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_checkin: {
        Args: { p_approved: boolean; p_checkin: string; p_reason?: string }
        Returns: {
          assignment_id: string
          checkin_date: string
          created_at: string
          day_number: number
          foreground_seconds: number
          id: string
          is_approved_by_publisher: boolean
          is_duplicate_review: boolean
          met_target: boolean
          micro_question_answer: string | null
          rejection_reason: string | null
          review_similarity: number
          review_text: string
          reviewed_at: string | null
          risk_flags: NonNullable<Json>
          screenshot_path: string
          screenshot_phash: string
        }
        SetofOptions: {
          from: "*"
          to: "daily_checkins"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      start_campaign: {
        Args: { p_campaign: string }
        Returns: {
          app_name: string
          buffer_testers: number | null
          completed_at: string | null
          created_at: string
          currency: Database["public"]["Enums"]["currency_code"]
          daily_min_seconds: number
          description: string | null
          duration_days: number
          end_date: string | null
          id: string
          is_retest: boolean
          micro_questions: NonNullable<Json>
          opt_in_android_url: string | null
          opt_in_web_url: string | null
          package_name: string
          package_tier: Database["public"]["Enums"]["package_tier"]
          paid_with_credit: boolean
          parent_campaign_id: string | null
          price_amount: number
          publisher_id: string
          recruiting_started_at: string | null
          required_days: number
          required_testers: number
          reward_per_day: number
          start_date: string | null
          status: Database["public"]["Enums"]["campaign_status"]
          testing_instructions: string | null
          total_testers: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "test_campaigns"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      assignment_status:
        | "enrolled"
        | "active"
        | "completed"
        | "incomplete"
        | "dropped_out"
        | "removed"
      campaign_status:
        | "draft"
        | "pending_payment"
        | "recruiting"
        | "active"
        | "completed"
        | "failed"
        | "cancelled"
        | "retest_granted"
      currency_code: "TRY" | "USD"
      ledger_type:
        | "checkin_reward"
        | "checkin_reversal"
        | "release"
        | "bonus"
        | "forfeit"
        | "payout_hold"
        | "payout_refund"
        | "adjustment"
      package_tier: "starter" | "pro" | "deep_qa"
      payment_status: "pending" | "succeeded" | "failed" | "refunded"
      payout_status: "pending" | "paid" | "rejected"
      request_status: "pending" | "approved" | "rejected"
      user_role: "publisher" | "tester" | "admin"
      wallet_bucket: "pending" | "available"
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
      assignment_status: [
        "enrolled",
        "active",
        "completed",
        "incomplete",
        "dropped_out",
        "removed",
      ],
      campaign_status: [
        "draft",
        "pending_payment",
        "recruiting",
        "active",
        "completed",
        "failed",
        "cancelled",
        "retest_granted",
      ],
      currency_code: ["TRY", "USD"],
      ledger_type: [
        "checkin_reward",
        "checkin_reversal",
        "release",
        "bonus",
        "forfeit",
        "payout_hold",
        "payout_refund",
        "adjustment",
      ],
      package_tier: ["starter", "pro", "deep_qa"],
      payment_status: ["pending", "succeeded", "failed", "refunded"],
      payout_status: ["pending", "paid", "rejected"],
      request_status: ["pending", "approved", "rejected"],
      user_role: ["publisher", "tester", "admin"],
      wallet_bucket: ["pending", "available"],
    },
  },
} as const
