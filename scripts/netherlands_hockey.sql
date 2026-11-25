-- 图8附表：对所有代表团使用相同的项目范围，完成排名后才取出荷兰。
WITH golds AS (
    SELECT NOC AS noc, 'members' AS basis, sport_group = 'Hockey' AS hockey
    FROM read_parquet('data/processed/records.parquet')
    WHERE Year = 2024 AND Medal = 'Gold'
    UNION ALL
    SELECT country_code, 'events', discipline = 'Hockey'
    FROM read_json_auto('data/external/paris2024_medals.json')
    WHERE medal_code = 1
), counts AS (
    SELECT without_hockey, basis, noc, count(*) AS gold
    FROM golds
    CROSS JOIN (VALUES (false), (true)) AS scenario(without_hockey)
    WHERE NOT without_hockey OR NOT hockey
    GROUP BY without_hockey, basis, noc
), ranked AS (
    SELECT *,
           rank() OVER (PARTITION BY without_hockey, basis ORDER BY gold DESC) AS place,
           string_agg(noc, ',' ORDER BY noc) OVER (PARTITION BY without_hockey, basis, gold) AS same_gold
    FROM counts
)
SELECT without_hockey, basis, gold, place, same_gold
FROM ranked
WHERE noc = 'NED'
ORDER BY without_hockey, basis;
