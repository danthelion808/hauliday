export type Json = string | number | boolean | null | {
    [key: string]: Json | undefined;
} | Json[];
export type Database = {
    "public": {
        Tables: {
            "fx_rate": {
                Row: {
                    "as_of": string;
                    "base": string;
                    "card_realistic": number;
                    "created_at": string;
                    "id": string;
                    "quote": string;
                    "rate": number;
                    "source": string;
                };
                ComputedFields: never;
                Insert: {
                    "as_of": string;
                    "base": string;
                    "card_realistic": number;
                    "created_at"?: string;
                    "id"?: string;
                    "quote": string;
                    "rate": number;
                    "source": string;
                };
                Update: {
                    "as_of"?: string;
                    "base"?: string;
                    "card_realistic"?: number;
                    "created_at"?: string;
                    "id"?: string;
                    "quote"?: string;
                    "rate"?: number;
                    "source"?: string;
                };
                Relationships: [
                ];
            };
            "haul_item": {
                Row: {
                    "created_at": string;
                    "found_observation_id": string | null;
                    "id": string;
                    "note": string | null;
                    "paid_amount_minor": number | null;
                    "paid_currency": string | null;
                    "product_variant_id": string;
                    "status": string;
                    "target_amount_minor": number | null;
                    "target_currency": string | null;
                    "trip_id": string | null;
                    "updated_at": string;
                    "user_id": string;
                    "want_in": string | null;
                };
                ComputedFields: never;
                Insert: {
                    "created_at"?: string;
                    "found_observation_id"?: string | null;
                    "id"?: string;
                    "note"?: string | null;
                    "paid_amount_minor"?: number | null;
                    "paid_currency"?: string | null;
                    "product_variant_id": string;
                    "status"?: string;
                    "target_amount_minor"?: number | null;
                    "target_currency"?: string | null;
                    "trip_id"?: string | null;
                    "updated_at"?: string;
                    "user_id"?: string;
                    "want_in"?: string | null;
                };
                Update: {
                    "created_at"?: string;
                    "found_observation_id"?: string | null;
                    "id"?: string;
                    "note"?: string | null;
                    "paid_amount_minor"?: number | null;
                    "paid_currency"?: string | null;
                    "product_variant_id"?: string;
                    "status"?: string;
                    "target_amount_minor"?: number | null;
                    "target_currency"?: string | null;
                    "trip_id"?: string | null;
                    "updated_at"?: string;
                    "user_id"?: string;
                    "want_in"?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "haul_item_found_observation_id_fkey";
                        columns: [
                            "found_observation_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "observation";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "haul_item_product_variant_id_fkey";
                        columns: [
                            "product_variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "price_estimate_mv";
                        referencedColumns: [
                            "variant_id"
                        ];
                    },
                    {
                        foreignKeyName: "haul_item_product_variant_id_fkey";
                        columns: [
                            "product_variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "product_variant";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "haul_item_trip_id_fkey";
                        columns: [
                            "trip_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "trip";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "identifier": {
                Row: {
                    "created_at": string;
                    "determined_by": Database["public"]['Enums']["determined_by"] | null;
                    "id": string;
                    "id_type": Database["public"]['Enums']["identifier_type"];
                    "id_value": string;
                    "variant_id": string;
                };
                ComputedFields: never;
                Insert: {
                    "created_at"?: string;
                    "determined_by"?: Database["public"]['Enums']["determined_by"] | null;
                    "id"?: string;
                    "id_type": Database["public"]['Enums']["identifier_type"];
                    "id_value": string;
                    "variant_id": string;
                };
                Update: {
                    "created_at"?: string;
                    "determined_by"?: Database["public"]['Enums']["determined_by"] | null;
                    "id"?: string;
                    "id_type"?: Database["public"]['Enums']["identifier_type"];
                    "id_value"?: string;
                    "variant_id"?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "identifier_variant_id_fkey";
                        columns: [
                            "variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "price_estimate_mv";
                        referencedColumns: [
                            "variant_id"
                        ];
                    },
                    {
                        foreignKeyName: "identifier_variant_id_fkey";
                        columns: [
                            "variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "product_variant";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "identifier_link_proposal": {
                Row: {
                    "created_at": string;
                    "gtin": string;
                    "id": string;
                    "proposer_id": string;
                    "variant_id": string;
                };
                ComputedFields: never;
                Insert: {
                    "created_at"?: string;
                    "gtin": string;
                    "id"?: string;
                    "proposer_id"?: string;
                    "variant_id": string;
                };
                Update: {
                    "created_at"?: string;
                    "gtin"?: string;
                    "id"?: string;
                    "proposer_id"?: string;
                    "variant_id"?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "identifier_link_proposal_variant_id_fkey";
                        columns: [
                            "variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "price_estimate_mv";
                        referencedColumns: [
                            "variant_id"
                        ];
                    },
                    {
                        foreignKeyName: "identifier_link_proposal_variant_id_fkey";
                        columns: [
                            "variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "product_variant";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "market_rules": {
                Row: {
                    "checked_on": string | null;
                    "home_relief_currency": string | null;
                    "home_relief_long": number | null;
                    "home_relief_long_min_days": number | null;
                    "home_relief_short": number | null;
                    "market": string;
                    "notes": string | null;
                    "refund_model": string | null;
                    "source_url": string | null;
                    "taxfree_min_currency": string | null;
                    "taxfree_min_per_shop_day": number | null;
                    "taxfree_min_per_trip": number | null;
                    "taxfree_min_tax_inclusive": boolean | null;
                    "updated_at": string;
                    "vat_rate": number | null;
                    "verified": boolean;
                };
                ComputedFields: never;
                Insert: {
                    "checked_on"?: string | null;
                    "home_relief_currency"?: string | null;
                    "home_relief_long"?: number | null;
                    "home_relief_long_min_days"?: number | null;
                    "home_relief_short"?: number | null;
                    "market": string;
                    "notes"?: string | null;
                    "refund_model"?: string | null;
                    "source_url"?: string | null;
                    "taxfree_min_currency"?: string | null;
                    "taxfree_min_per_shop_day"?: number | null;
                    "taxfree_min_per_trip"?: number | null;
                    "taxfree_min_tax_inclusive"?: boolean | null;
                    "updated_at"?: string;
                    "vat_rate"?: number | null;
                    "verified"?: boolean;
                };
                Update: {
                    "checked_on"?: string | null;
                    "home_relief_currency"?: string | null;
                    "home_relief_long"?: number | null;
                    "home_relief_long_min_days"?: number | null;
                    "home_relief_short"?: number | null;
                    "market"?: string;
                    "notes"?: string | null;
                    "refund_model"?: string | null;
                    "source_url"?: string | null;
                    "taxfree_min_currency"?: string | null;
                    "taxfree_min_per_shop_day"?: number | null;
                    "taxfree_min_per_trip"?: number | null;
                    "taxfree_min_tax_inclusive"?: boolean | null;
                    "updated_at"?: string;
                    "vat_rate"?: number | null;
                    "verified"?: boolean;
                };
                Relationships: [
                ];
            };
            "observation": {
                Row: {
                    "amount_minor": number;
                    "channel": Database["public"]['Enums']["channel"];
                    "created_at": string;
                    "currency": string;
                    "evidence_verified": boolean;
                    "id": string;
                    "locality": string | null;
                    "observed_on": string;
                    "observer_id": string | null;
                    "photo_id": string | null;
                    "retailer_id": string;
                    "source": Database["public"]['Enums']["obs_source"];
                    "source_url": string | null;
                    "store_id": string | null;
                    "superseded_by": string | null;
                    "tax_inclusive": boolean;
                    "tax_rate_applied": number | null;
                    "variant_id": string;
                };
                ComputedFields: never;
                Insert: {
                    "amount_minor": number;
                    "channel": Database["public"]['Enums']["channel"];
                    "created_at"?: string;
                    "currency": string;
                    "evidence_verified"?: boolean;
                    "id"?: string;
                    "locality"?: string | null;
                    "observed_on": string;
                    "observer_id"?: string | null;
                    "photo_id"?: string | null;
                    "retailer_id": string;
                    "source": Database["public"]['Enums']["obs_source"];
                    "source_url"?: string | null;
                    "store_id"?: string | null;
                    "superseded_by"?: string | null;
                    "tax_inclusive": boolean;
                    "tax_rate_applied"?: number | null;
                    "variant_id": string;
                };
                Update: {
                    "amount_minor"?: number;
                    "channel"?: Database["public"]['Enums']["channel"];
                    "created_at"?: string;
                    "currency"?: string;
                    "evidence_verified"?: boolean;
                    "id"?: string;
                    "locality"?: string | null;
                    "observed_on"?: string;
                    "observer_id"?: string | null;
                    "photo_id"?: string | null;
                    "retailer_id"?: string;
                    "source"?: Database["public"]['Enums']["obs_source"];
                    "source_url"?: string | null;
                    "store_id"?: string | null;
                    "superseded_by"?: string | null;
                    "tax_inclusive"?: boolean;
                    "tax_rate_applied"?: number | null;
                    "variant_id"?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "observation_retailer_id_fkey";
                        columns: [
                            "retailer_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "retailer";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "observation_store_id_fkey";
                        columns: [
                            "store_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "store";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "observation_superseded_by_fkey";
                        columns: [
                            "superseded_by"
                        ];
                        isOneToOne: false;
                        referencedRelation: "observation";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "observation_variant_id_fkey";
                        columns: [
                            "variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "price_estimate_mv";
                        referencedColumns: [
                            "variant_id"
                        ];
                    },
                    {
                        foreignKeyName: "observation_variant_id_fkey";
                        columns: [
                            "variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "product_variant";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "observation_flag": {
                Row: {
                    "created_at": string;
                    "flagged_by": string | null;
                    "id": string;
                    "observation_id": string;
                    "reason": string | null;
                };
                ComputedFields: never;
                Insert: {
                    "created_at"?: string;
                    "flagged_by"?: string | null;
                    "id"?: string;
                    "observation_id": string;
                    "reason"?: string | null;
                };
                Update: {
                    "created_at"?: string;
                    "flagged_by"?: string | null;
                    "id"?: string;
                    "observation_id"?: string;
                    "reason"?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "observation_flag_observation_id_fkey";
                        columns: [
                            "observation_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "observation";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "observer_trust": {
                Row: {
                    "confirmed_count": number;
                    "created_at": string;
                    "flagged_count": number;
                    "score": number;
                    "tier": Database["public"]['Enums']["trust_tier"];
                    "updated_at": string;
                    "user_id": string;
                };
                ComputedFields: never;
                Insert: {
                    "confirmed_count"?: number;
                    "created_at"?: string;
                    "flagged_count"?: number;
                    "score"?: number;
                    "tier"?: Database["public"]['Enums']["trust_tier"];
                    "updated_at"?: string;
                    "user_id": string;
                };
                Update: {
                    "confirmed_count"?: number;
                    "created_at"?: string;
                    "flagged_count"?: number;
                    "score"?: number;
                    "tier"?: Database["public"]['Enums']["trust_tier"];
                    "updated_at"?: string;
                    "user_id"?: string;
                };
                Relationships: [
                ];
            };
            "product": {
                Row: {
                    "brand": string;
                    "category": string | null;
                    "created_at": string;
                    "form": string | null;
                    "id": string;
                    "name": string;
                    "updated_at": string;
                };
                ComputedFields: never;
                Insert: {
                    "brand": string;
                    "category"?: string | null;
                    "created_at"?: string;
                    "form"?: string | null;
                    "id"?: string;
                    "name": string;
                    "updated_at"?: string;
                };
                Update: {
                    "brand"?: string;
                    "category"?: string | null;
                    "created_at"?: string;
                    "form"?: string | null;
                    "id"?: string;
                    "name"?: string;
                    "updated_at"?: string;
                };
                Relationships: [
                ];
            };
            "product_variant": {
                Row: {
                    "canonical_name": string;
                    "created_at": string;
                    "formulation_note": string | null;
                    "id": string;
                    "market": string;
                    "pack_count": number;
                    "product_id": string;
                    "size_unit": string | null;
                    "size_value": number | null;
                    "updated_at": string;
                };
                ComputedFields: never;
                Insert: {
                    "canonical_name": string;
                    "created_at"?: string;
                    "formulation_note"?: string | null;
                    "id"?: string;
                    "market": string;
                    "pack_count"?: number;
                    "product_id": string;
                    "size_unit"?: string | null;
                    "size_value"?: number | null;
                    "updated_at"?: string;
                };
                Update: {
                    "canonical_name"?: string;
                    "created_at"?: string;
                    "formulation_note"?: string | null;
                    "id"?: string;
                    "market"?: string;
                    "pack_count"?: number;
                    "product_id"?: string;
                    "size_unit"?: string | null;
                    "size_value"?: number | null;
                    "updated_at"?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "product_variant_product_id_fkey";
                        columns: [
                            "product_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "product";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "profile": {
                Row: {
                    "avatar_url": string | null;
                    "birth_year": number | null;
                    "country": string | null;
                    "created_at": string;
                    "display_name": string | null;
                    "first_name": string | null;
                    "gender": string | null;
                    "last_name": string | null;
                    "updated_at": string;
                    "user_id": string;
                };
                ComputedFields: never;
                Insert: {
                    "avatar_url"?: string | null;
                    "birth_year"?: number | null;
                    "country"?: string | null;
                    "created_at"?: string;
                    "display_name"?: string | null;
                    "first_name"?: string | null;
                    "gender"?: string | null;
                    "last_name"?: string | null;
                    "updated_at"?: string;
                    "user_id": string;
                };
                Update: {
                    "avatar_url"?: string | null;
                    "birth_year"?: number | null;
                    "country"?: string | null;
                    "created_at"?: string;
                    "display_name"?: string | null;
                    "first_name"?: string | null;
                    "gender"?: string | null;
                    "last_name"?: string | null;
                    "updated_at"?: string;
                    "user_id"?: string;
                };
                Relationships: [
                ];
            };
            "retailer": {
                Row: {
                    "country": string;
                    "created_at": string;
                    "default_channel": Database["public"]['Enums']["channel"];
                    "id": string;
                    "name": string;
                    "updated_at": string;
                };
                ComputedFields: never;
                Insert: {
                    "country": string;
                    "created_at"?: string;
                    "default_channel": Database["public"]['Enums']["channel"];
                    "id"?: string;
                    "name": string;
                    "updated_at"?: string;
                };
                Update: {
                    "country"?: string;
                    "created_at"?: string;
                    "default_channel"?: Database["public"]['Enums']["channel"];
                    "id"?: string;
                    "name"?: string;
                    "updated_at"?: string;
                };
                Relationships: [
                ];
            };
            "store": {
                Row: {
                    "address": string | null;
                    "area": string | null;
                    "created_at": string;
                    "google_place_id": string | null;
                    "id": string;
                    "lat": number | null;
                    "lng": number | null;
                    "name": string | null;
                    "retailer_id": string;
                    "updated_at": string;
                };
                ComputedFields: never;
                Insert: {
                    "address"?: string | null;
                    "area"?: string | null;
                    "created_at"?: string;
                    "google_place_id"?: string | null;
                    "id"?: string;
                    "lat"?: number | null;
                    "lng"?: number | null;
                    "name"?: string | null;
                    "retailer_id": string;
                    "updated_at"?: string;
                };
                Update: {
                    "address"?: string | null;
                    "area"?: string | null;
                    "created_at"?: string;
                    "google_place_id"?: string | null;
                    "id"?: string;
                    "lat"?: number | null;
                    "lng"?: number | null;
                    "name"?: string | null;
                    "retailer_id"?: string;
                    "updated_at"?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "store_retailer_id_fkey";
                        columns: [
                            "retailer_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "retailer";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "trip": {
                Row: {
                    "city": string;
                    "created_at": string;
                    "dest_market": string;
                    "ends_on": string;
                    "home_market": string;
                    "id": string;
                    "starts_on": string;
                    "updated_at": string;
                    "user_id": string;
                };
                ComputedFields: never;
                Insert: {
                    "city": string;
                    "created_at"?: string;
                    "dest_market": string;
                    "ends_on": string;
                    "home_market"?: string;
                    "id"?: string;
                    "starts_on": string;
                    "updated_at"?: string;
                    "user_id"?: string;
                };
                Update: {
                    "city"?: string;
                    "created_at"?: string;
                    "dest_market"?: string;
                    "ends_on"?: string;
                    "home_market"?: string;
                    "id"?: string;
                    "starts_on"?: string;
                    "updated_at"?: string;
                    "user_id"?: string;
                };
                Relationships: [
                ];
            };
            "variant_equivalence": {
                Row: {
                    "confidence": number | null;
                    "created_at": string;
                    "determined_by": Database["public"]['Enums']["determined_by"];
                    "id": string;
                    "notes": string | null;
                    "relation": Database["public"]['Enums']["equivalence_relation"];
                    "variant_a": string;
                    "variant_b": string;
                };
                ComputedFields: never;
                Insert: {
                    "confidence"?: number | null;
                    "created_at"?: string;
                    "determined_by": Database["public"]['Enums']["determined_by"];
                    "id"?: string;
                    "notes"?: string | null;
                    "relation": Database["public"]['Enums']["equivalence_relation"];
                    "variant_a": string;
                    "variant_b": string;
                };
                Update: {
                    "confidence"?: number | null;
                    "created_at"?: string;
                    "determined_by"?: Database["public"]['Enums']["determined_by"];
                    "id"?: string;
                    "notes"?: string | null;
                    "relation"?: Database["public"]['Enums']["equivalence_relation"];
                    "variant_a"?: string;
                    "variant_b"?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "variant_equivalence_variant_a_fkey";
                        columns: [
                            "variant_a"
                        ];
                        isOneToOne: false;
                        referencedRelation: "price_estimate_mv";
                        referencedColumns: [
                            "variant_id"
                        ];
                    },
                    {
                        foreignKeyName: "variant_equivalence_variant_a_fkey";
                        columns: [
                            "variant_a"
                        ];
                        isOneToOne: false;
                        referencedRelation: "product_variant";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "variant_equivalence_variant_b_fkey";
                        columns: [
                            "variant_b"
                        ];
                        isOneToOne: false;
                        referencedRelation: "price_estimate_mv";
                        referencedColumns: [
                            "variant_id"
                        ];
                    },
                    {
                        foreignKeyName: "variant_equivalence_variant_b_fkey";
                        columns: [
                            "variant_b"
                        ];
                        isOneToOne: false;
                        referencedRelation: "product_variant";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "watchlist": {
                Row: {
                    "created_at": string;
                    "dest_country": string | null;
                    "note": string | null;
                    "target_amount_minor": number | null;
                    "target_currency": string | null;
                    "user_id": string;
                    "variant_id": string;
                };
                ComputedFields: never;
                Insert: {
                    "created_at"?: string;
                    "dest_country"?: string | null;
                    "note"?: string | null;
                    "target_amount_minor"?: number | null;
                    "target_currency"?: string | null;
                    "user_id": string;
                    "variant_id": string;
                };
                Update: {
                    "created_at"?: string;
                    "dest_country"?: string | null;
                    "note"?: string | null;
                    "target_amount_minor"?: number | null;
                    "target_currency"?: string | null;
                    "user_id"?: string;
                    "variant_id"?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "watchlist_variant_id_fkey";
                        columns: [
                            "variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "price_estimate_mv";
                        referencedColumns: [
                            "variant_id"
                        ];
                    },
                    {
                        foreignKeyName: "watchlist_variant_id_fkey";
                        columns: [
                            "variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "product_variant";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
        };
        Views: {
            "price_estimate_mv": {
                Row: {
                    "amount_minor": number | null;
                    "channel": Database["public"]['Enums']["channel"] | null;
                    "confidence": number | null;
                    "country": string;
                    "currency": string | null;
                    "dominant_source": Database["public"]['Enums']["obs_source"] | null;
                    "freshest_observed_on": string | null;
                    "observation_count": number | null;
                    "variant_id": string;
                };
                ComputedFields: never;
                Relationships: [
                ];
            };
        };
        Functions: {
            "best_buys": {
                Args: {
                    "p_dest": string;
                    "p_home"?: string;
                };
                Returns: {
                    "brand": string;
                    "dest_amount_minor": number;
                    "dest_confidence": number;
                    "dest_count": number;
                    "dest_currency": string;
                    "dest_freshest": string;
                    "dest_source": Database["public"]['Enums']["obs_source"];
                    "gtin": string;
                    "home_amount_minor": number;
                    "home_channel": Database["public"]['Enums']["channel"];
                    "home_confidence": number;
                    "home_count": number;
                    "home_currency": string;
                    "market": string;
                    "product_name": string;
                    "size_unit": string;
                    "size_value": number;
                    "variant_id": string;
                }[];
            };
            "catalogue_categories": {
                Args: Record<PropertyKey, never>;
                Returns: {
                    "category": string;
                    "item_count": number;
                }[];
            };
            "find_or_create_retailer": {
                Args: {
                    "p_channel"?: Database["public"]['Enums']["channel"];
                    "p_country": string;
                    "p_name": string;
                };
                Returns: string;
            };
            "find_or_create_store": {
                Args: {
                    "p_area"?: string;
                    "p_name": string;
                    "p_retailer_id": string;
                };
                Returns: string;
            };
            "find_or_create_store_by_place": {
                Args: {
                    "p_address"?: string;
                    "p_lat"?: number;
                    "p_lng"?: number;
                    "p_name": string;
                    "p_place_id": string;
                    "p_retailer_id": string;
                };
                Returns: string;
            };
            "price_estimate": {
                Args: {
                    "p_channel": Database["public"]['Enums']["channel"];
                    "p_country": string;
                    "p_variant_id": string;
                };
                Returns: Database["public"]['CompositeTypes']["price_estimate_result"];
                SetofOptions: {
                    from: "*";
                    to: "price_estimate_result";
                    isOneToOne: true;
                    isSetofReturn: false;
                };
            };
            "propose_identifier_link": {
                Args: {
                    "p_gtin": string;
                    "p_variant_id": string;
                };
                Returns: string;
            };
            "refresh_price_estimates": {
                Args: Record<PropertyKey, never>;
                Returns: undefined;
            };
            "retailer_prices": {
                Args: {
                    "p_channel": Database["public"]['Enums']["channel"];
                    "p_country": string;
                    "p_variant_id": string;
                };
                Returns: {
                    "amount_minor": number;
                    "currency": string;
                    "freshest_observed_on": string;
                    "observation_count": number;
                    "retailer_id": string;
                    "retailer_name": string;
                }[];
            };
            "search_catalogue": {
                Args: {
                    "p_category"?: string;
                    "p_country"?: string;
                    "p_query": string;
                };
                Returns: {
                    "brand": string;
                    "canonical_name": string;
                    "category": string;
                    "est_amount_minor": number;
                    "est_confidence": number;
                    "est_count": number;
                    "est_currency": string;
                    "form": string;
                    "gtin": string;
                    "market": string;
                    "product_name": string;
                    "size_unit": string;
                    "size_value": number;
                    "variant_id": string;
                }[];
            };
            "watchlist_items": {
                Args: {
                    "p_country"?: string;
                };
                Returns: {
                    "brand": string;
                    "canonical_name": string;
                    "dest_country": string;
                    "est_amount_minor": number;
                    "est_confidence": number;
                    "est_count": number;
                    "est_currency": string;
                    "gtin": string;
                    "market": string;
                    "note": string;
                    "product_name": string;
                    "saved_at": string;
                    "size_unit": string;
                    "size_value": number;
                    "target_amount_minor": number;
                    "target_currency": string;
                    "variant_id": string;
                }[];
            };
        };
        Enums: {
            "channel": "online" | "in_store";
            "determined_by": "human" | "llm" | "gtin";
            "equivalence_relation": "identical" | "equivalent" | "similar" | "different";
            "identifier_type": "gtin" | "jan" | "ean" | "upc" | "asin" | "sku";
            "obs_source": "human" | "feed" | "scrape" | "llm_grounded" | "seed";
            "trust_tier": "new" | "trusted" | "verified" | "flagged";
        };
        CompositeTypes: {
            "price_estimate_result": {
                "amount_minor": number | null;
                "currency": string | null;
                "confidence": number | null;
                "observation_count": number | null;
                "freshest_observed_on": string | null;
                "dominant_source": Database["public"]['Enums']["obs_source"] | null;
            };
        };
    };
};
type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;
type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];
export type Tables<DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | {
    schema: keyof DatabaseWithoutInternals;
}, TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
} ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"]) : never = never> = DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
} ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
    Row: infer R;
} ? R : never : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
    Row: infer R;
} ? R : never : never;
export type TablesInsert<DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | {
    schema: keyof DatabaseWithoutInternals;
}, TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
} ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] : never = never> = DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
} ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
    Insert: infer I;
} ? I : never : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
    Insert: infer I;
} ? I : never : never;
export type TablesUpdate<DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | {
    schema: keyof DatabaseWithoutInternals;
}, TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
} ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] : never = never> = DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
} ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
    Update: infer U;
} ? U : never : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
    Update: infer U;
} ? U : never : never;
export type Enums<DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | {
    schema: keyof DatabaseWithoutInternals;
}, EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
} ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"] : never = never> = DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
} ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName] : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions] : never;
export type CompositeTypes<PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"] | {
    schema: keyof DatabaseWithoutInternals;
}, CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
} ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"] : never = never> = PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
} ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName] : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"] ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions] : never;
export const Constants = {
    "public": {
        Enums: {
            "channel": ["online", "in_store"], "determined_by": ["human", "llm", "gtin"], "equivalence_relation": ["identical", "equivalent", "similar", "different"], "identifier_type": ["gtin", "jan", "ean", "upc", "asin", "sku"], "obs_source": ["human", "feed", "scrape", "llm_grounded", "seed"], "trust_tier": ["new", "trusted", "verified", "flagged"]
        }
    }
} as const;
