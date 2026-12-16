-- =====================================================================
-- Farmer register (minggu ini + 7 minggu sebelumnya) + atribusi
-- Duta / UTM / farm / order Toling-Masker-Benih + total sales H+7.
--
-- ORDER
--  * Baris order (customer_360 + ecommerce non-Shopify, non-cancel)
--    ada di CTE `order_lines`, diagregasi sekali di `order_summary`.
--  * Rentang H+7 = tanggal register (H+0) s/d register + 7 hari.
--    Order di H+8 dst tidak dihitung.
--      total_sales_h7       = total sales SEMUA item di rentang H+7
--      total_sales_benih_h7 = total sales kategori Benih di rentang H+7
--      items_h7             = daftar SEMUA item yang dipesan di rentang H+7
--
-- DUTA / AREA MANAGER
--  * Area manager & PIC mengikuti logika base_farmers + pic_map.
--  * Area manager 'Muhammad Wahyu Ghifari' -> 'Sazali Wandana' (duta internal).
--  * Duta HKP Auction -> area manager & PIC dikosongkan.
--
-- UTM SOURCE (urutan prioritas)
--  tahap 1 - aturan dasar
--    1. no HP di daftar Toko Keliling                 -> Toko Keliling
--    2. duta berakhiran "test" / AM internal          -> Duta from Internal Team
--    3. duta lainnya                                  -> Duta from External Team
--    4. order Toling di hari register                 -> Toko Keliling
--    5. google + organic/article                      -> Organic
--    6. google + cpc + campaign kosong / hanya angka  -> Google Ads
--    7. google + name lain + campaign kosong          -> Google Ads
--    8. google + name ada + campaign terisi           -> Identified Campaigns
--    9. utm_source asli GADN                          -> Google Ads
--   10. organic + google                              -> Google Ads
--   11. organic + facebook/meta/instagram             -> Meta
--   12. organic didaftarkan orang lain                -> Injected User
--   13. lainnya                                       -> utm_source asli
--  tahap 2 - Identified Campaigns / Organic
--    * bukan Identified tapi campaign / name ada '-' / '_' -> Identified Campaigns
--    * Identified + campaign kosong / petaniproapp
--        + referral_utm berakhiran BwE / wcB               -> Organic
--    * Identified tapi campaign & name tanpa '-' / '_'     -> Organic
--  tahap 3 - campaign_name (hanya Identified Campaigns)
--  tahap 4 - campaign_name di daftar Google Ads            -> Google Ads
--  tahap 5 - khusus yang masih Organic:
--    * order Benih di hari register                        -> Purchasing Topaz
--    * view produk Topaz di app SEBELUM register           -> Topaz
--  tahap 6 - override khusus (menang atas semua aturan):
--    * no HP di daftar Injected Topaz                      -> Injected Topaz from Toko Sawit
--    * duta_id di daftar HKP Auction                       -> HKP Auction
--    * duta_id di daftar Mandiri                           -> Duta from Mandiri Program
--
-- UTM event app hanya dari event: home_open, login, signup,
--   home_success, welcome_intro_open.
-- View Topaz dari flatten_eventapp_raw (app sawitproretail / sawitprobisnis,
--   item_name mengandung 'topaz'), dicocokkan via user_pseudo_id / user_id.
-- No HP dicocokkan setelah dinormalisasi: hanya digit, tanpa prefix 62 / 0.
-- =====================================================================
WITH
    toMonday(toDate(now('Asia/Jakarta'))) - INTERVAL 7 WEEK AS period_start,
    toDate(now('Asia/Jakarta')) + 1                         AS period_end,

    -- No HP farmer -> 'Toko Keliling'
    -- (sudah dinormalisasi: hanya digit, tanpa prefix 62 / 0)
    [
        '85266759011', '82251257231', '85271665789', '83167803438', '82381610040',
        '85356210717', '82386219380', '82172367127', '81170705599', '81343218595',
        '81268581499', '81275537972', '85265686601', '85363624016', '81269944666',
        '82237792319', '85278678787', '82296368686', '85376366252', '82285385545',
        '81276291011', '85749474043', '82170661660', '82287398406'
    ] AS toko_keliling_phones,

    -- No HP farmer -> 'Injected Topaz from Toko Sawit'
    -- (sudah dinormalisasi: hanya digit, tanpa prefix 62 / 0)
    [
        '82135838017', '8111641214',  '82260090374', '82148099098', '82373826255',
        '85249609008', '81356067231', '81367784800', '82298430641', '81378660012',
        '81522621590', '81276908497', '82245819012', '82260648249', '82254083664',
        '82269638562', '82177793221', '81291033254', '8136579402',  '81348685244',
        '85768350837', '82169484651', '82284268152', '85167565176', '82288011803',
        '82255502294', '82386315279', '82148305286', '85248582863', '81232189326',
        '81319766791', '81278039160', '82251096190', '82342908343', '81276144352',
        '81170751190', '82386306964', '82149218132', '87732757656', '81341531914',
        '8116392852',  '85265264044', '82285137475', '85129834326', '82374821782',
        '82129174896', '85278000199', '895401150661','81299030313', '85369068331',
        '82371584590', '81267787177', '82213117254', '81219053964', '81343703003',
        '82156698871', '81265751821', '81256960776', '81365835564'
    ] AS injected_topaz_phones,

    -- Duta ID yang dihitung 'HKP Auction'
    [
        'd3013058-bc06-438e-846e-bd7424b0fb7e'
    ] AS duta_hkp_ids,

    -- Duta ID yang dihitung 'Duta from Mandiri Program'
    [
        'f0843c9c-ff43-4d1d-ab27-ab346e125026',
        'c1b2b206-2818-4d69-8e2b-08c1db654959'
    ] AS duta_mandiri_ids,

    -- App yang dipakai untuk deteksi view produk Topaz
    [ 'sawitproretail', 'sawitprobisnis' ] AS topaz_app_types,

    -- Campaign yang dihitung Google Ads
    -- (ternormalisasi: huruf kecil, spasi / '-' / '_' -> '-')
    [
        'app-purchase-campaign-dg',          -- App Purchase Campaign - DG
        'app-register-campaign-dg',          -- App-Register-Campaign-DG
        'app-install-campaign-tbs-kampar',   -- App-Install-Campaign-TBS-Kampar
        'app-purchase-dg-kalimantan',        -- App-Purchase-DG-Kalimantan
        'hkp-auction-30nov-new'              -- HKP-Auction-30Nov-NEW
    ] AS google_ads_campaigns,

    -- pic_map: key = UPPER(TRIM(alias)), value = pic
    map(
        'YOBI ARESONA TEST',     'Yobi Aresona TEST',
        'YOBI ARESONA',          'Yobi Aresona TEST',
        'EDI SUTARSAN TEST',     'Edi Sutarsan Test',
        'EDI SUTARSAN',          'Edi Sutarsan Test',
        'GHIFARI KAMIL TEST',    'Ghifari Kamil Test',
        'HENDRIK BUDIANTO TEST', 'Hendrik Budianto TEST',
        'HENDRIK BUDIANTO',      'Hendrik Budianto TEST',
        'JOKO PRESTIWO TEST',    'Joko Prestiwo Test',
        'JOKO PRESTIWO',         'Joko Prestiwo Test',
        'RUDI TEST',             'Rudi Nirwana',
        'RUDI NIRWANA TEST',     'Rudi Nirwana',
        'RUDI NIRWANA',          'Rudi Nirwana',
        'SAZALI WANDANA TEST',   'Sazali Wandana Test',
        'SAZALI WANDANA',        'Sazali Wandana Test',
        'SIMON TEST',            'Simon Sutrado Simanjuntak',
        'WAHAB TEST',            'Muhammad Abdul Wahab',
        'MUHAMMAD ABDUL WAHAB',  'Muhammad Abdul Wahab'
    ) AS pic_map,

-- ---------------------------------------------------------------------
-- Farmer yang register di periode
-- ---------------------------------------------------------------------
farmers AS (
    SELECT
        id, name, phone_no, email, created_by, created_date,
        toDate(created_date) AS register_date,
        referral_utm, utm_source, user_role
    FROM sawitpro_datamart.datamart_user
    WHERE status = 'REGISTERED'
      AND is_active = TRUE
      AND id NOT IN ('df27bf4c-2314-4e91-a8b3-11b5ca86f3f7')
      AND (user_role ILIKE '%FARMER%' OR user_role ILIKE '%estate%')
      AND toDate(created_date) >= period_start
      AND toDate(created_date) <  period_end
    LIMIT 1 BY id
),

-- ---------------------------------------------------------------------
-- Duta: lead terakhir per farmer + KYC (duta & farmer sendiri)
-- ---------------------------------------------------------------------
latest_leads AS (
    SELECT ambassador_user_id, leads_user_id, status
    FROM ambassador_leads
    WHERE leads_user_id IN (SELECT id FROM farmers)
    ORDER BY leads_user_id, updated_at_utc0 DESC
    LIMIT 1 BY leads_user_id
),

unique_kyc AS (
    SELECT
        user_id,
        updated_by,
        toDateTime(toInt64(created_at_utc0) / 1000) + INTERVAL 7 HOUR AS join_date_duta
    FROM ambassador_kyc
    WHERE status = 'VERIFIED'
    ORDER BY user_id, created_at_utc0 ASC
    LIMIT 1 BY user_id
),

-- ---------------------------------------------------------------------
-- UTM dari event app (hanya event onboarding / login)
-- ---------------------------------------------------------------------
event_utm AS (
    SELECT
        user_id,
        anyIf(utm_source_name,           ifNull(utm_source_name, '') != '')           AS utm_source_name,
        anyIf(utm_source_source,         ifNull(utm_source_source, '') != '')         AS utm_source_source,
        anyIf(stslc_utm_medium,          ifNull(stslc_utm_medium, '') != '')          AS stslc_utm_medium,
        anyIf(stslc_utm_campaign,        ifNull(stslc_utm_campaign, '') != '')        AS stslc_utm_campaign,
        anyIf(stslc_utm_source_platform, ifNull(stslc_utm_source_platform, '') != '') AS stslc_utm_source_platform,
        anyIf(stslc_ad_group_name,       ifNull(stslc_ad_group_name, '') != '')       AS stslc_ad_group_name
    FROM flatten_eventapp
    WHERE user_id IN (SELECT id FROM farmers)
      AND event_name IN ('home_open', 'login', 'signup', 'home_success', 'welcome_intro_open')
    GROUP BY user_id
),

-- ---------------------------------------------------------------------
-- View produk Topaz SEBELUM register
--  * farmer_pseudo : semua user_pseudo_id milik farmer (dari event mana pun
--                    yang sudah ada user_id-nya) -> untuk menangkap view
--                    yang terjadi sebelum login / register
--  * topaz_view    : 1 baris per farmer yang view Topaz sebelum created_date
-- ---------------------------------------------------------------------
farmer_pseudo AS (
    SELECT DISTINCT
        user_pseudo_id,
        user_id
    FROM flatten_eventapp_raw
    WHERE user_id IN (SELECT id FROM farmers)
      AND ifNull(user_pseudo_id, '') != ''
      AND app_type IN topaz_app_types
),

topaz_view AS (
    SELECT
        f.id                AS user_id,
        min(v.event_time)   AS first_topaz_view_time,
        1                   AS viewed_topaz_before_register
    FROM (
        -- cocok via user_pseudo_id (sebelum register user_id biasanya kosong)
        SELECT fp.user_id AS user_id, r.event_time AS event_time
        FROM flatten_eventapp_raw AS r
        INNER JOIN farmer_pseudo AS fp ON fp.user_pseudo_id = r.user_pseudo_id
        WHERE r.app_type IN topaz_app_types
          AND r.item_name ILIKE '%topaz%'
          AND r.user_pseudo_id IN (SELECT user_pseudo_id FROM farmer_pseudo)

        UNION ALL

        -- cocok langsung via user_id
        SELECT r.user_id AS user_id, r.event_time AS event_time
        FROM flatten_eventapp_raw AS r
        WHERE r.app_type IN topaz_app_types
          AND r.item_name ILIKE '%topaz%'
          AND r.user_id IN (SELECT id FROM farmers)
    ) AS v
    INNER JOIN farmers AS f ON f.id = v.user_id
    WHERE v.event_time < f.created_date
    GROUP BY f.id
),

-- ---------------------------------------------------------------------
-- Farm milik farmer (array diurutkan berdasarkan tanggal farm dibuat)
-- ---------------------------------------------------------------------
data_farm AS (
    SELECT
        user_id,
        count()                               AS jumlah_farm,
        sum(area_hectare)                     AS total_area_hectare,
        min(farm_created_at_utc7)             AS first_farm_created_at,
        arraySort(groupArray((
            farm_created_at_utc7, farm_id, fm_name, area_hectare,
            fm_district, fm_regency, fm_province
        )))                                   AS farms,
        arrayMap(x -> x.3, farms)             AS farm_name,
        arrayMap(x -> x.4, farms)             AS detail_hectare,
        arrayMap(x -> [x.5, x.6, x.7], farms) AS location,
        arrayMap(x -> x.7, farms)             AS province,
        arrayMap(x -> x.6, farms)             AS regency,
        arrayMap(x -> x.5, farms)             AS district
    FROM (
        SELECT
            owner_id                 AS user_id,
            farm_id,
            ifNull(farm_name, '')    AS fm_name,
            ifNull(area_hectare, 0)  AS area_hectare,
            farm_created_at_utc7,
            ifNull(district, '')     AS fm_district,
            ifNull(regency, '')      AS fm_regency,
            ifNull(province, '')     AS fm_province
        FROM sawitpro_datamart.dim_farm
        WHERE owner_id IN (SELECT id FROM farmers)
          AND `f.is_active` = TRUE
        LIMIT 1 BY farm_id
    )
    GROUP BY user_id
),

-- ---------------------------------------------------------------------
-- Baris order 2026 (customer_360 + ecommerce non-Shopify), non-cancel
-- ---------------------------------------------------------------------
order_lines AS (
    SELECT user_id, dates, item, prod_cat, sales_amount
    FROM (
        SELECT
            d.user_id                                   AS user_id,
            d.dates                                     AS dates,
            d.item                                      AS item,
            d.invoice_no                                AS invoice_no,
            d.product_category                          AS prod_cat,
            ifNull(d.sale_order_status, '')             AS sale_order_status,
            d.order_line_state                          AS order_line_state,
            -- ASUMSI: nama kolom GMV di datamart_customer_360 = potential_gmvs
            CAST(ifNull(d.potential_gmvs, 0) AS Int64)  AS sales_amount
        FROM sawitpro_datamart.datamart_customer_360 AS d
        WHERE d.user_id IN (SELECT id FROM farmers)
          AND d.dates >= '2026-01-01'

        UNION ALL

        SELECT
            e.user_id,
            CAST(toDate(toTimeZone(e.sale_order_created_time, 'Asia/Jakarta')) AS Nullable(Date)),
            e.item,
            e.invoice_no,
            CAST(e.product_cat AS Nullable(String)),
            toString(e.sale_order_status),
            CAST(NULL AS Nullable(String)),
            -- harga item + ongkir dibagi rata ke semua item di invoice
            CAST(ifNull(
                e.total_price_idr + ifNull(
                    e.total_shipping_cost / nullIf(count(e.item) OVER (PARTITION BY e.invoice_no), 0),
                    0),
                0) AS Int64)
        FROM sawitpro_datamart.datamart_ecommerce AS e
        WHERE (e.invoice_status = 'PAID' OR toString(e.sale_order_status) IN ('COMPLETED', '32'))
          AND e.invoice_no NOT IN (SELECT invoice_no FROM sawitpro_datamart.fct_new_sale_order_shopify)
          AND e.sale_order_id IN (SELECT id FROM default.sale_order)
          AND e.user_id IN (SELECT id FROM default.user WHERE fraud_flag != 5)
          AND e.user_id IN (SELECT id FROM farmers)
    )
    WHERE dates >= '2026-01-01'
      AND concat('#', splitByChar('/', ifNull(invoice_no, ''))[2]) != '#B2B1940'
      AND ifNull(order_line_state, '') != 'cancel'
      AND sale_order_status != 'CANCELLED'
),

-- ---------------------------------------------------------------------
-- 1 baris per farmer: tanggal order terakhir per tipe
-- + total sales & item di rentang H+0 s/d H+7
-- ---------------------------------------------------------------------
order_summary AS (
    SELECT
        user_id,
        maxIf(dates, order_type = 'Toling')                   AS last_toling_order_date,
        maxIf(dates, order_type = 'Masker')                   AS last_masker_order_date,
        maxIf(dates, order_type = 'Benih')                    AS last_benih_order_date,
        maxIf(dates, order_type IN ('Toling', 'Masker'))      AS last_sale_order_date,
        countIf(order_type = 'Benih' AND is_register_day) > 0 AS has_benih_on_register_date,
        sumIf(sales_amount, in_h7)                            AS total_sales_h7,
        sumIf(sales_amount, in_h7 AND order_type = 'Benih')   AS total_sales_benih_h7,
        arraySort(groupUniqArrayIf(item, in_h7))              AS items_h7
    FROM (
        SELECT
            ol.user_id                                        AS user_id,
            ol.dates                                          AS dates,
            ol.item                                           AS item,
            ol.sales_amount                                   AS sales_amount,
            ol.dates = f.register_date                        AS is_register_day,
            ol.dates >= f.register_date
                AND ol.dates <= f.register_date + 7           AS in_h7,
            multiIf(
                ol.item ILIKE '%masker%',                       'Masker',
                lower(trim(ifNull(ol.prod_cat, ''))) = 'benih', 'Benih',
                ol.prod_cat = 'Toling'
                    AND NOT match(ol.item, '(?i)herb')
                    AND ol.item NOT ILIKE 'Benih Sawit Topaz 1-3 Seri 4 (100 butir)%'
                    AND ol.item NOT ILIKE '%layanan%'
                    AND ol.item NOT ILIKE '%minyak%',           'Toling',
                ''
            )                                                 AS order_type
        FROM order_lines AS ol
        INNER JOIN farmers AS f ON f.id = ol.user_id
    )
    GROUP BY user_id
),

-- ---------------------------------------------------------------------
-- Gabungan semua atribut per farmer
-- ---------------------------------------------------------------------
base AS (
    SELECT
        -- farmer
        f.id                          AS farmer_id,
        f.name                        AS farmer_name,
        f.phone_no                    AS farmer_phone,
        f.email                       AS farmer_email,
        f.created_date                AS join_date_farmer,
        toMonday(f.created_date)      AS join_week_farmer,
        f.user_role                   AS user_role,
        f.created_by                  AS created_by,
        f.referral_utm                AS referral_utm,
        f.utm_source                  AS utm_source_original,

        -- utm event app
        ev.utm_source_name            AS utm_source_name,
        ev.utm_source_source          AS utm_source_source,
        ev.stslc_utm_medium           AS stslc_utm_medium,
        ev.stslc_utm_campaign         AS stslc_utm_campaign,
        ev.stslc_utm_source_platform  AS stslc_utm_source_platform,
        ev.stslc_ad_group_name        AS stslc_ad_group_name,
        match(trim(ifNull(ev.stslc_utm_campaign, '')), '[-_]') AS campaign_has_sep,
        match(trim(ifNull(ev.utm_source_name, '')),    '[-_]') AS name_has_sep,

        -- view Topaz sebelum register
        ifNull(tv.viewed_topaz_before_register, 0) = 1         AS viewed_topaz_before_register,
        if(viewed_topaz_before_register, tv.first_topaz_view_time, NULL)
                                                               AS first_topaz_view_time,

        -- duta
        ifNull(al.status, '')                  AS status_under_duta,
        status_under_duta IN ('SALE', 'LEADS') AS under_duta,
        u_duta.id                     AS duta_id,
        u_duta.name                   AS duta_name,
        u_duta.phone_no               AS duta_phone,
        ak.join_date_duta             AS join_date_duta,
        ifNull(u_duta.name, '') != ''                    AS has_duta,
        ifNull(sk.user_id = f.id, 0)                     AS is_self_duta,   -- farmer punya KYC duta sendiri
        multiIf(has_duta, u_duta.name, is_self_duta, f.name, '') AS duta_or_self_name,
        if(has_duta, u_duta.name, f.name)                AS duta_or_farmer_name,
        has(duta_hkp_ids,     ifNull(u_duta.id, ''))     AS is_hkp_duta,
        has(duta_mandiri_ids, ifNull(u_duta.id, ''))     AS is_mandiri_duta,

        -- area manager
        multiIf(
            ifNull(u_am.name, '') = 'Fauzy Nurazhari Pane'
                OR ifNull(u_self_am.name, '') = 'Fauzy Nurazhari Pane', 'Fauzy Nur Azhari Pane Test',
            ifNull(u_am.name, '') = 'Rudi Nirwana Test'
                OR ifNull(u_self_am.name, '') = 'Rudi Nirwana Test',    'Rudi Test',
            ifNull(duta_or_self_name, '') = 'Hendrik Budianto',         'Hendrik Budianto',
            ifNull(duta_or_farmer_name, '') ILIKE '%test%',             duta_or_farmer_name,
            ifNull(trim(u_am.name), '') != '',                          u_am.name,
            NULL
        )                                                AS area_manager_raw,
        match(trim(ifNull(area_manager_raw, '')),
              '(?i)^muhammad\\s+wahyu\\s+ghifari(\\s+test)?$') AS is_internal_am,
        multiIf(
            is_hkp_duta,    NULL,               -- duta HKP Auction: area manager & pic kosong
            is_internal_am, 'Sazali Wandana',
            area_manager_raw
        )                                                AS area_manager,

        -- pic
        upper(trim(ifNull(area_manager, '')))            AS am_key,
        if(am_key = '', NULL,
            trim(replaceRegexpOne(
                if(mapContains(pic_map, am_key), pic_map[am_key], trim(area_manager)),
                '(?i)\\s*test\\s*$', '')))               AS pic,

        ifNull(u_am.name, '') = 'Fauzy Nurazhari Pane'
            OR ifNull(u_duta.name, '') ILIKE '%test%'
            OR is_internal_am                            AS is_test_duta,

        -- farm
        df.jumlah_farm                AS jumlah_farm,
        df.total_area_hectare         AS total_area_hectare,
        df.detail_hectare             AS detail_hectare,
        df.farm_name                  AS farm_name,
        df.location                   AS location,
        df.province                   AS province,
        df.regency                    AS regency,
        df.district                   AS district,
        df.first_farm_created_at      AS first_farm_created_at,

        -- order
        os.last_sale_order_date                  AS last_sale_order_date,
        os.last_toling_order_date                AS last_toling_order_date,
        os.last_masker_order_date                AS last_masker_order_date,
        os.last_benih_order_date                 AS last_benih_order_date,
        ifNull(os.has_benih_on_register_date, 0) AS has_benih_on_register_date,
        ifNull(os.total_sales_h7, 0)             AS total_sales_h7,
        ifNull(os.total_sales_benih_h7, 0)       AS total_sales_benih_h7,
        os.items_h7                              AS items_h7
    FROM farmers AS f
    LEFT JOIN latest_leads  AS al        ON al.leads_user_id = f.id
    LEFT JOIN event_utm     AS ev        ON ev.user_id       = f.id
    LEFT JOIN topaz_view    AS tv        ON tv.user_id       = f.id
    LEFT JOIN default.user  AS u_duta    ON u_duta.id        = al.ambassador_user_id
    LEFT JOIN unique_kyc    AS ak        ON ak.user_id       = al.ambassador_user_id
    LEFT JOIN default.user  AS u_am      ON u_am.id          = ak.updated_by
    LEFT JOIN unique_kyc    AS sk        ON sk.user_id       = f.id
    LEFT JOIN default.user  AS u_self_am ON u_self_am.id     = sk.updated_by
    LEFT JOIN data_farm     AS df        ON df.user_id       = f.id
    LEFT JOIN order_summary AS os        ON os.user_id       = f.id
),

-- ---------------------------------------------------------------------
-- Atribusi utm_source + campaign_name (6 tahap, lihat header)
-- ---------------------------------------------------------------------
attributed AS (
    SELECT
        *,

        -- helper: nilai yang sudah dinormalisasi
        replaceRegexpOne(replaceRegexpAll(ifNull(farmer_phone, ''), '[^0-9]', ''), '^(62|0)', '')
                                                     AS phone_norm,
        lower(trim(ifNull(utm_source_source, '')))   AS src_lc,
        lower(trim(ifNull(utm_source_name, '')))     AS name_lc,
        lower(trim(ifNull(stslc_utm_campaign, '')))  AS campaign_lc,
        lower(trim(ifNull(utm_source_original, ''))) AS orig_lc,

        -- ---------- tahap 1: aturan dasar ----------
        multiIf(
            has(toko_keliling_phones, phone_norm),               'Toko Keliling',
            under_duta AND has_duta
                AND (match(ifNull(duta_name, ''), '(?i)test\\s*$') OR is_internal_am),
                                                                 'Duta from Internal Team',
            under_duta AND has_duta,                             'Duta from External Team',
            toDate(join_date_farmer) = last_toling_order_date,   'Toko Keliling',
            -- toDate(join_date_farmer) = last_masker_order_date, 'Purchase Masker',

            src_lc = 'google' AND name_lc IN ('organic', 'article'),
                                                                 'Organic',
            src_lc = 'google' AND name_lc = 'cpc'
                AND (campaign_lc = '' OR match(campaign_lc, '^[0-9]+$')),
                                                                 'Google Ads',
            src_lc = 'google' AND name_lc != '' AND campaign_lc = '',
                                                                 'Google Ads',
            src_lc = 'google' AND name_lc != '' AND campaign_lc != '',
                                                                 'Identified Campaigns',

            orig_lc = 'gadn',                                    'Google Ads',
            orig_lc = 'organic' AND src_lc = 'google',           'Google Ads',
            orig_lc = 'organic' AND match(src_lc, 'facebook|meta|instagram'),
                                                                 'Meta',
            orig_lc = 'organic'
                AND ifNull(created_by, '') != ''
                AND created_by != farmer_id,                     'Injected User',
            utm_source_original
        )                                                AS utm_source_raw,

        utm_source_raw != 'Identified Campaigns'
            AND (campaign_has_sep OR name_has_sep)       AS is_sep_campaign,

        -- ---------- tahap 2: Identified Campaigns / Organic ----------
        multiIf(
            is_sep_campaign,                                     'Identified Campaigns',
            utm_source_raw = 'Identified Campaigns'
                AND campaign_lc IN ('', 'petaniproapp')
                AND match(trim(ifNull(referral_utm, '')), '(BwE|wcB)$'),
                                                                 'Organic',
            utm_source_raw = 'Identified Campaigns'
                AND NOT campaign_has_sep
                AND NOT name_has_sep,                            'Organic',
            utm_source_raw
        )                                                AS utm_source_ic,

        -- ---------- tahap 3: campaign_name (hanya Identified Campaigns) ----------
        if(utm_source_ic = 'Identified Campaigns',
            nullIf(trim(ifNull(multiIf(
                is_sep_campaign AND campaign_has_sep,            stslc_utm_campaign,
                is_sep_campaign,                                 utm_source_name,
                campaign_lc = 'petaniproapp' AND src_lc = 'customer-service',
                                                                 'customer-service',
                campaign_lc = 'petaniproapp' AND name_lc = 'petaniproapp',
                                                                 splitByChar('&', ifNull(referral_utm, ''))[1],
                campaign_lc = 'petaniproapp',                    utm_source_name,
                campaign_lc = '' AND name_lc = '',               referral_utm,
                stslc_utm_campaign
            ), '')), ''),
            NULL
        )                                                AS campaign_name,

        -- ---------- tahap 4: campaign Google Ads ----------
        has(google_ads_campaigns,
            lower(replaceRegexpAll(trim(ifNull(campaign_name, '')), '[\\s_-]+', '-')))
                                                         AS is_google_ads_campaign,
        if(is_google_ads_campaign, 'Google Ads', utm_source_ic) AS utm_source_gads,

        -- ---------- tahap 5: Organic -> Purchasing Topaz / Topaz ----------
        lower(trim(ifNull(utm_source_gads, ''))) = 'organic' AS is_organic,
        multiIf(
            is_organic AND has_benih_on_register_date,           'Purchasing Topaz',
            is_organic AND viewed_topaz_before_register,         'Topaz',
            utm_source_gads
        )                                                AS utm_source_topaz,

        -- ---------- tahap 6: override khusus ----------
        multiIf(
            has(injected_topaz_phones, phone_norm),              'Injected Topaz from Toko Sawit',
            under_duta AND has_duta AND is_hkp_duta,             'HKP Auction',
            under_duta AND has_duta AND is_mandiri_duta,         'Duta from Mandiri Program',
            utm_source_topaz
        )                                                AS utm_source
    FROM base
)

SELECT DISTINCT
    join_week_farmer                          AS minggu_register,
    if(under_duta, 'Under Duta', 'Non Duta')  AS akuisisi_type,
    farmer_id,
    farmer_name,
    farmer_phone,
    farmer_email,
    join_date_farmer,
    user_role,
    created_by,

    -- farm
    jumlah_farm,
    total_area_hectare,
    detail_hectare,
    farm_name,
    location,
    province,
    regency,
    district,
    first_farm_created_at,

    -- order
    last_sale_order_date,
    last_toling_order_date,
    last_masker_order_date,
    last_benih_order_date,
    total_sales_h7,
    total_sales_benih_h7,
    items_h7,

    -- utm
    referral_utm,
    utm_source,
    campaign_name,
    first_topaz_view_time,
    nullIf(utm_source_name, '')               AS utm_source_name,
    nullIf(utm_source_source, '')             AS utm_source_source,
    nullIf(stslc_utm_medium, '')              AS stslc_utm_medium,
    nullIf(stslc_utm_campaign, '')            AS stslc_utm_campaign,
    nullIf(stslc_utm_source_platform, '')     AS stslc_utm_source_platform,
    nullIf(stslc_ad_group_name, '')           AS stslc_ad_group_name,

    -- duta
    nullIf(status_under_duta, '')             AS status_under_duta,
    if(under_duta, duta_id, NULL)             AS duta_id,
    if(under_duta, duta_name, NULL)           AS duta_name,
    if(under_duta, duta_phone, NULL)          AS duta_phone,
    if(under_duta, join_date_duta, NULL)      AS join_date_duta,
    if(under_duta, area_manager, NULL)        AS area_manager,
    if(under_duta AND has_duta, pic, NULL)    AS pic,
    under_duta AND is_test_duta               AS is_test_duta
FROM attributed
ORDER BY join_date_farmer DESC
