export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.5';
  };
  public: {
    Tables: {
      assets: {
        Row: {
          category_id: string | null;
          created_at: string | null;
          daily_rate: number;
          health_score: number;
          id: string;
          image_url: string | null;
          name: string;
          quarantine_booking_id: string | null;
          quarantine_condition_event_id: string | null;
          quarantine_maintenance_log_id: string | null;
          quarantine_reason: string | null;
          quarantined_at: string | null;
          replacement_value: number;
          sku: string;
          status: string;
          tenant_id: string;
          updated_at: string | null;
        };
        Insert: {
          category_id?: string | null;
          created_at?: string | null;
          daily_rate?: number;
          health_score?: number;
          id?: string;
          image_url?: string | null;
          name: string;
          quarantine_booking_id?: string | null;
          quarantine_condition_event_id?: string | null;
          quarantine_maintenance_log_id?: string | null;
          quarantine_reason?: string | null;
          quarantined_at?: string | null;
          replacement_value?: number;
          sku: string;
          status?: string;
          tenant_id: string;
          updated_at?: string | null;
        };
        Update: {
          category_id?: string | null;
          created_at?: string | null;
          daily_rate?: number;
          health_score?: number;
          id?: string;
          image_url?: string | null;
          name?: string;
          quarantine_booking_id?: string | null;
          quarantine_condition_event_id?: string | null;
          quarantine_maintenance_log_id?: string | null;
          quarantine_reason?: string | null;
          quarantined_at?: string | null;
          replacement_value?: number;
          sku?: string;
          status?: string;
          tenant_id?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'assets_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'assets_tenant_id_fkey';
            columns: ['tenant_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      booking_assets: {
        Row: {
          asset_id: string;
          booking_id: string;
        };
        Insert: {
          asset_id: string;
          booking_id: string;
        };
        Update: {
          asset_id?: string;
          booking_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'booking_assets_asset_id_fkey';
            columns: ['asset_id'];
            isOneToOne: false;
            referencedRelation: 'assets';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'booking_assets_booking_id_fkey';
            columns: ['booking_id'];
            isOneToOne: false;
            referencedRelation: 'bookings';
            referencedColumns: ['id'];
          },
        ];
      };
      bookings: {
        Row: {
          created_at: string | null;
          customer_id: string;
          delivery_type: string | null;
          end_date: string;
          id: string;
          insurance_type: string | null;
          start_date: string;
          status: string;
          tenant_id: string;
          total_amount: number;
          subtotal: number | null;
          discount: number | null;
          tax_amount: number | null;
          tax_rate: number | null;
          tax_name: string | null;
          advance_paid: number | null;
          security_deposit: number | null;
          notes: string | null;
          payment_method: string | null;
          discount_type: string | null;
          discount_value: number | null;
          share_token: string | null;
          actual_handover_at: string | null;
          actual_return_at: string | null;
          pickup_at: string | null;
          return_at: string | null;
          booking_timezone: string | null;
          is_legacy_migrated: boolean | null;
          pricing_days_snapshot: number | null;
          place_of_supply: string | null;
          tax_type: string | null;
          shop_state: string | null;
          shop_gstin: string | null;
          shop_name: string | null;
          shop_address: string | null;
          customer_state: string | null;
          tax_mode: string;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string | null;
          customer_id: string;
          delivery_type?: string | null;
          end_date: string;
          id?: string;
          insurance_type?: string | null;
          start_date: string;
          status?: string;
          tenant_id: string;
          total_amount?: number;
          subtotal?: number | null;
          discount?: number | null;
          tax_amount?: number | null;
          tax_rate?: number | null;
          tax_name?: string | null;
          advance_paid?: number | null;
          security_deposit?: number | null;
          notes?: string | null;
          payment_method?: string | null;
          discount_type?: string | null;
          discount_value?: number | null;
          share_token?: string | null;
          actual_handover_at?: string | null;
          actual_return_at?: string | null;
          pickup_at?: string | null;
          return_at?: string | null;
          booking_timezone?: string | null;
          is_legacy_migrated?: boolean | null;
          pricing_days_snapshot?: number | null;
          place_of_supply?: string | null;
          tax_type?: string | null;
          shop_state?: string | null;
          shop_gstin?: string | null;
          shop_name?: string | null;
          shop_address?: string | null;
          customer_state?: string | null;
          tax_mode?: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          customer_id?: string;
          delivery_type?: string | null;
          end_date?: string;
          id?: string;
          insurance_type?: string | null;
          start_date?: string;
          status?: string;
          tenant_id?: string;
          total_amount?: number;
          subtotal?: number | null;
          discount?: number | null;
          tax_amount?: number | null;
          tax_rate?: number | null;
          tax_name?: string | null;
          advance_paid?: number | null;
          security_deposit?: number | null;
          notes?: string | null;
          payment_method?: string | null;
          discount_type?: string | null;
          discount_value?: number | null;
          share_token?: string | null;
          actual_handover_at?: string | null;
          actual_return_at?: string | null;
          pickup_at?: string | null;
          return_at?: string | null;
          booking_timezone?: string | null;
          is_legacy_migrated?: boolean | null;
          pricing_days_snapshot?: number | null;
          place_of_supply?: string | null;
          tax_type?: string | null;
          shop_state?: string | null;
          shop_gstin?: string | null;
          shop_name?: string | null;
          shop_address?: string | null;
          customer_state?: string | null;
          tax_mode?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'bookings_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'customers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bookings_tenant_id_fkey';
            columns: ['tenant_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      contact_inquiries: {
        Row: {
          business_type: string | null;
          created_at: string;
          email: string;
          id: string;
          message: string;
          name: string;
          phone: string | null;
          status: string;
          topic: string;
        };
        Insert: {
          business_type?: string | null;
          created_at?: string;
          email: string;
          id?: string;
          message: string;
          name: string;
          phone?: string | null;
          status?: string;
          topic?: string;
        };
        Update: {
          business_type?: string | null;
          created_at?: string;
          email?: string;
          id?: string;
          message?: string;
          name?: string;
          phone?: string | null;
          status?: string;
          topic?: string;
        };
        Relationships: [];
      };
      billing_webhook_events: {
        Row: {
          error_message: string | null;
          event_key: string;
          event_type: string;
          processed_at: string | null;
          razorpay_order_id: string | null;
          razorpay_payment_id: string | null;
          received_at: string;
          status: string;
          tenant_id: string | null;
        };
        Insert: {
          error_message?: string | null;
          event_key: string;
          event_type: string;
          processed_at?: string | null;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          received_at?: string;
          status?: string;
          tenant_id?: string | null;
        };
        Update: {
          error_message?: string | null;
          event_key?: string;
          event_type?: string;
          processed_at?: string | null;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          received_at?: string;
          status?: string;
          tenant_id?: string | null;
        };
        Relationships: [];
      };
      subscription_payments: {
        Row: {
          id: string;
          tenant_id: string;
          plan_id: string;
          billing_cycle: string;
          amount_paise: number;
          currency: string;
          status: string;
          razorpay_order_id: string | null;
          razorpay_payment_id: string | null;
          receipt_reference: string | null;
          period_start: string;
          period_end: string;
          paid_at: string;
          refunded_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          plan_id: string;
          billing_cycle: string;
          amount_paise: number;
          currency?: string;
          status?: string;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          receipt_reference?: string | null;
          period_start: string;
          period_end: string;
          paid_at?: string;
          refunded_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          plan_id?: string;
          billing_cycle?: string;
          amount_paise?: number;
          currency?: string;
          status?: string;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          receipt_reference?: string | null;
          period_start?: string;
          period_end?: string;
          paid_at?: string;
          refunded_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'subscription_payments_tenant_id_fkey';
            columns: ['tenant_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      subscriptions: {
        Row: {
          billing_cycle: string;
          created_at: string;
          current_period_end: string | null;
          current_period_start: string | null;
          id: string;
          last_payment_amount_paise: number | null;
          last_payment_currency: string | null;
          last_payment_error: string | null;
          last_payment_failed_at: string | null;
          last_payment_status: string | null;
          last_receipt_reference: string | null;
          pending_amount_paise: number | null;
          pending_billing_cycle: string | null;
          pending_order_id: string | null;
          pending_plan_id: string | null;
          pending_receipt_reference: string | null;
          plan_id: string;
          razorpay_customer_id: string | null;
          razorpay_order_id: string | null;
          razorpay_payment_id: string | null;
          razorpay_subscription_id: string | null;
          status: string;
          tenant_id: string;
          trial_ends_at: string | null;
          updated_at: string;
        };
        Insert: {
          billing_cycle?: string;
          created_at?: string;
          current_period_end?: string | null;
          current_period_start?: string | null;
          id?: string;
          last_payment_amount_paise?: number | null;
          last_payment_currency?: string | null;
          last_payment_error?: string | null;
          last_payment_failed_at?: string | null;
          last_payment_status?: string | null;
          last_receipt_reference?: string | null;
          pending_amount_paise?: number | null;
          pending_billing_cycle?: string | null;
          pending_order_id?: string | null;
          pending_plan_id?: string | null;
          pending_receipt_reference?: string | null;
          plan_id?: string;
          razorpay_customer_id?: string | null;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          razorpay_subscription_id?: string | null;
          status?: string;
          tenant_id: string;
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Update: {
          billing_cycle?: string;
          created_at?: string;
          current_period_end?: string | null;
          current_period_start?: string | null;
          id?: string;
          last_payment_amount_paise?: number | null;
          last_payment_currency?: string | null;
          last_payment_error?: string | null;
          last_payment_failed_at?: string | null;
          last_payment_status?: string | null;
          last_receipt_reference?: string | null;
          pending_amount_paise?: number | null;
          pending_billing_cycle?: string | null;
          pending_order_id?: string | null;
          pending_plan_id?: string | null;
          pending_receipt_reference?: string | null;
          plan_id?: string;
          razorpay_customer_id?: string | null;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          razorpay_subscription_id?: string | null;
          status?: string;
          tenant_id?: string;
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      waitlist_leads: {
        Row: {
          created_at: string;
          email: string;
          id: string;
          platform: string;
          source: string;
        };
        Insert: {
          created_at?: string;
          email: string;
          id?: string;
          platform?: string;
          source?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          id?: string;
          platform?: string;
          source?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          checklist_template: Json | null;
          created_at: string | null;
          id: string;
          image_url: string | null;
          name: string;
          tenant_id: string;
          updated_at: string | null;
        };
        Insert: {
          checklist_template?: Json | null;
          created_at?: string | null;
          id?: string;
          image_url?: string | null;
          name: string;
          tenant_id: string;
          updated_at?: string | null;
        };
        Update: {
          checklist_template?: Json | null;
          created_at?: string | null;
          id?: string;
          image_url?: string | null;
          name?: string;
          tenant_id?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'categories_tenant_id_fkey';
            columns: ['tenant_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      booking_condition_events: {
        Row: {
          asset_id: string;
          booking_id: string;
          checklist_snapshot: Json;
          created_at: string;
          event_type: string;
          has_damage: boolean;
          has_missing: boolean;
          id: string;
          locked_at: string | null;
          notes: string | null;
          quarantine_requested: boolean;
          recorded_at: string;
          recorded_by: string;
          tenant_id: string;
          updated_at: string;
        };
        Insert: {
          asset_id: string;
          booking_id: string;
          checklist_snapshot?: Json;
          created_at?: string;
          event_type: string;
          has_damage?: boolean;
          has_missing?: boolean;
          id?: string;
          locked_at?: string | null;
          notes?: string | null;
          quarantine_requested?: boolean;
          recorded_at?: string;
          recorded_by: string;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          asset_id?: string;
          booking_id?: string;
          checklist_snapshot?: Json;
          created_at?: string;
          event_type?: string;
          has_damage?: boolean;
          has_missing?: boolean;
          id?: string;
          locked_at?: string | null;
          notes?: string | null;
          quarantine_requested?: boolean;
          recorded_at?: string;
          recorded_by?: string;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'booking_condition_events_asset_id_fkey';
            columns: ['asset_id'];
            isOneToOne: false;
            referencedRelation: 'assets';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'booking_condition_events_booking_id_fkey';
            columns: ['booking_id'];
            isOneToOne: false;
            referencedRelation: 'bookings';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'booking_condition_events_tenant_id_fkey';
            columns: ['tenant_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      booking_condition_photos: {
        Row: {
          asset_id: string;
          booking_id: string;
          caption: string | null;
          condition_event_id: string;
          created_at: string;
          event_type: string;
          file_size_bytes: number;
          id: string;
          mime_type: string;
          status: string;
          storage_path: string;
          tenant_id: string;
          updated_at: string;
          uploaded_at: string;
          uploaded_by: string;
        };
        Insert: {
          asset_id: string;
          booking_id: string;
          caption?: string | null;
          condition_event_id: string;
          created_at?: string;
          event_type: string;
          file_size_bytes?: number;
          id?: string;
          mime_type: string;
          status?: string;
          storage_path: string;
          tenant_id: string;
          updated_at?: string;
          uploaded_at?: string;
          uploaded_by: string;
        };
        Update: {
          asset_id?: string;
          booking_id?: string;
          caption?: string | null;
          condition_event_id?: string;
          created_at?: string;
          event_type?: string;
          file_size_bytes?: number;
          id?: string;
          mime_type?: string;
          status?: string;
          storage_path?: string;
          tenant_id?: string;
          updated_at?: string;
          uploaded_at?: string;
          uploaded_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'booking_condition_photos_asset_id_fkey';
            columns: ['asset_id'];
            isOneToOne: false;
            referencedRelation: 'assets';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'booking_condition_photos_booking_id_fkey';
            columns: ['booking_id'];
            isOneToOne: false;
            referencedRelation: 'bookings';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'booking_condition_photos_condition_event_id_fkey';
            columns: ['condition_event_id'];
            isOneToOne: false;
            referencedRelation: 'booking_condition_events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'booking_condition_photos_tenant_id_fkey';
            columns: ['tenant_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      condition_photo_payment_links: {
        Row: {
          condition_photo_id: string;
          created_at: string;
          payment_id: string;
          tenant_id: string;
        };
        Insert: {
          condition_photo_id: string;
          created_at?: string;
          payment_id: string;
          tenant_id: string;
        };
        Update: {
          condition_photo_id?: string;
          created_at?: string;
          payment_id?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'condition_photo_payment_links_condition_photo_id_fkey';
            columns: ['condition_photo_id'];
            isOneToOne: false;
            referencedRelation: 'booking_condition_photos';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'condition_photo_payment_links_payment_id_fkey';
            columns: ['payment_id'];
            isOneToOne: false;
            referencedRelation: 'payments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'condition_photo_payment_links_tenant_id_fkey';
            columns: ['tenant_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      customer_documents: {
        Row: {
          customer_id: string;
          document_type: string;
          document_url: string;
          id: string;
          tenant_id: string;
          uploaded_at: string | null;
          verification_status: string | null;
        };
        Insert: {
          customer_id: string;
          document_type: string;
          document_url: string;
          id?: string;
          tenant_id: string;
          uploaded_at?: string | null;
          verification_status?: string | null;
        };
        Update: {
          customer_id?: string;
          document_type?: string;
          document_url?: string;
          id?: string;
          tenant_id?: string;
          uploaded_at?: string | null;
          verification_status?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'customer_documents_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'customers';
            referencedColumns: ['id'];
          },
        ];
      };
      customers: {
        Row: {
          address: string | null;
          avatar_url: string | null;
          created_at: string | null;
          dob: string | null;
          email: string | null;
          id: string;
          kyc_status: string | null;
          name: string;
          notes: string | null;
          phone: string | null;
          tenant_id: string;
          tier: string | null;
          updated_at: string | null;
        };
        Insert: {
          address?: string | null;
          avatar_url?: string | null;
          created_at?: string | null;
          dob?: string | null;
          email?: string | null;
          id?: string;
          kyc_status?: string | null;
          name: string;
          notes?: string | null;
          phone?: string | null;
          tenant_id: string;
          tier?: string | null;
          updated_at?: string | null;
        };
        Update: {
          address?: string | null;
          avatar_url?: string | null;
          created_at?: string | null;
          dob?: string | null;
          email?: string | null;
          id?: string;
          kyc_status?: string | null;
          name?: string;
          notes?: string | null;
          phone?: string | null;
          tenant_id?: string;
          tier?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'customers_tenant_id_fkey';
            columns: ['tenant_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      maintenance_logs: {
        Row: {
          asset_id: string;
          cost: number | null;
          created_at: string | null;
          date: string;
          description: string | null;
          id: string;
          scheduled_end_at: string | null;
          scheduled_start_at: string | null;
          status: string | null;
          technician: string | null;
          updated_at: string | null;
        };
        Insert: {
          asset_id: string;
          cost?: number | null;
          created_at?: string | null;
          date?: string;
          description?: string | null;
          id?: string;
          scheduled_end_at?: string | null;
          scheduled_start_at?: string | null;
          status?: string | null;
          technician?: string | null;
          updated_at?: string | null;
        };
        Update: {
          asset_id?: string;
          cost?: number | null;
          created_at?: string | null;
          date?: string;
          description?: string | null;
          id?: string;
          scheduled_end_at?: string | null;
          scheduled_start_at?: string | null;
          status?: string | null;
          technician?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'maintenance_logs_asset_id_fkey';
            columns: ['asset_id'];
            isOneToOne: false;
            referencedRelation: 'assets';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          created_at: string | null;
          id: string;
          is_read: boolean;
          link: string | null;
          message: string;
          tenant_id: string;
          title: string;
          type: string;
        };
        Insert: {
          created_at?: string | null;
          id?: string;
          is_read?: boolean;
          link?: string | null;
          message: string;
          tenant_id: string;
          title: string;
          type?: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          is_read?: boolean;
          link?: string | null;
          message?: string;
          tenant_id?: string;
          title?: string;
          type?: string;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          amount: number;
          booking_id: string;
          created_at: string;
          direction: number;
          id: string;
          kind: string;
          method: string;
          note: string | null;
          paid_at: string;
          reversal_of: string | null;
          tenant_id: string;
        };
        Insert: {
          amount: number;
          booking_id: string;
          created_at?: string;
          direction?: number;
          id?: string;
          kind: string;
          method?: string;
          note?: string | null;
          paid_at?: string;
          reversal_of?: string | null;
          tenant_id: string;
        };
        Update: {
          amount?: number;
          booking_id?: string;
          created_at?: string;
          direction?: number;
          id?: string;
          kind?: string;
          method?: string;
          note?: string | null;
          paid_at?: string;
          reversal_of?: string | null;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'payments_booking_id_fkey';
            columns: ['booking_id'];
            isOneToOne: false;
            referencedRelation: 'bookings';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_reversal_of_fkey';
            columns: ['reversal_of'];
            isOneToOne: true;
            referencedRelation: 'payments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_tenant_id_fkey';
            columns: ['tenant_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          business_address: string | null;
          business_email: string | null;
          business_name: string;
          business_state: string | null;
          created_at: string | null;
          currency: string | null;
          default_delivery_fee: number | null;
          default_security_deposit: number | null;
          demo_last_reset_at: string | null;
          full_name: string | null;
          id: string;
          industry: string | null;
          insurance_basic_rate: number | null;
          insurance_premium_rate: number | null;
          invoice_prefix: string | null;
          invoice_terms: string | null;
          is_demo: boolean;
          logo_url: string | null;
          onboarding_completed: boolean | null;
          phone: string | null;
          preferences: Json | null;
          sac_code: string | null;
          tax_enabled: boolean | null;
          tax_id: string | null;
          tax_name: string | null;
          tax_rate: number | null;
          timezone: string | null;
          updated_at: string | null;
        };
        Insert: {
          avatar_url?: string | null;
          business_address?: string | null;
          business_email?: string | null;
          business_name: string;
          business_state?: string | null;
          created_at?: string | null;
          currency?: string | null;
          default_delivery_fee?: number | null;
          default_security_deposit?: number | null;
          demo_last_reset_at?: string | null;
          full_name?: string | null;
          id: string;
          industry?: string | null;
          insurance_basic_rate?: number | null;
          insurance_premium_rate?: number | null;
          invoice_prefix?: string | null;
          invoice_terms?: string | null;
          is_demo?: boolean;
          logo_url?: string | null;
          onboarding_completed?: boolean | null;
          phone?: string | null;
          preferences?: Json | null;
          sac_code?: string | null;
          tax_enabled?: boolean | null;
          tax_id?: string | null;
          tax_name?: string | null;
          tax_rate?: number | null;
          timezone?: string | null;
          updated_at?: string | null;
        };
        Update: {
          avatar_url?: string | null;
          business_address?: string | null;
          business_email?: string | null;
          business_name?: string;
          business_state?: string | null;
          created_at?: string | null;
          currency?: string | null;
          default_delivery_fee?: number | null;
          default_security_deposit?: number | null;
          demo_last_reset_at?: string | null;
          full_name?: string | null;
          id?: string;
          industry?: string | null;
          insurance_basic_rate?: number | null;
          insurance_premium_rate?: number | null;
          invoice_prefix?: string | null;
          invoice_terms?: string | null;
          is_demo?: boolean;
          logo_url?: string | null;
          onboarding_completed?: boolean | null;
          phone?: string | null;
          preferences?: Json | null;
          sac_code?: string | null;
          tax_enabled?: boolean | null;
          tax_id?: string | null;
          tax_name?: string | null;
          tax_rate?: number | null;
          timezone?: string | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      booking_ledger_summary: {
        Row: {
          amount_due: number;
          booking_id: string;
          collected: number;
          damage_fees: number;
          deposit_applied: number;
          deposit_balance: number;
          deposit_held: number;
          deposit_refunded: number;
          extra_fees: number;
          late_fees: number;
          overpaid: number;
          payments_collected: number;
          rent_charged: number;
          tenant_id: string;
          total_charged: number;
        };
        Relationships: [
          {
            foreignKeyName: 'bookings_tenant_id_fkey';
            columns: ['tenant_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Functions: {
      activate_subscription_atomic: {
        Args: {
          p_amount_paise: number;
          p_billing_cycle: string;
          p_currency: string;
          p_notification_message: string;
          p_notification_title: string;
          p_now?: string;
          p_period_end: string;
          p_period_start: string;
          p_plan_id: string;
          p_razorpay_order_id: string | null;
          p_razorpay_payment_id: string | null;
          p_receipt_reference: string | null;
          p_tenant_id: string;
        };
        Returns: Json;
      };
      add_payment_ledger_entry_atomic: {
        Args: {
          p_amount: number;
          p_booking_id: string;
          p_kind: string;
          p_method?: string;
          p_note?: string | null;
          p_paid_at?: string;
          p_tenant_id: string;
        };
        Returns: Database['public']['Tables']['payments']['Row'];
      };
      create_booking_atomic: {
        Args: {
          p_asset_ids: string[];
          p_booking: Json;
          p_initial_ledger?: Json;
        };
        Returns: Database['public']['Tables']['bookings']['Row'];
      };
      reverse_payment_ledger_entry_atomic: {
        Args: {
          p_booking_id: string;
          p_payment_id: string;
          p_reason?: string | null;
          p_tenant_id: string;
        };
        Returns: Database['public']['Tables']['payments']['Row'];
      };
      update_booking_atomic: {
        Args: {
          p_asset_ids: string[];
          p_booking_id: string;
          p_ledger_entries?: Json;
          p_replace_assets: boolean;
          p_tenant_id: string;
          p_updates: Json;
        };
        Returns: Database['public']['Tables']['bookings']['Row'];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
