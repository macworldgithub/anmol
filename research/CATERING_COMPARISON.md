# Catering check: bot (Excel) vs real Tripleseat answers

Live test events 2140-2145, "Testing for AI solutions - Catering Check N", dated Jan-Jun 2029. Each copies the food lines of one real closed event (no client names). The bot follows the Excel exactly; the Result column compares the first line of each description.

## Summary

| Check | Guests | Date | Lines | Same | Close (within 1/3 tray) | Bot higher | Bot lower | Different unit | Not in food table |
|---|---|---|---|---|---|---|---|---|---|
| 1 (#2140) | 100 | 13 Jan 2029 | 22 | 11 | 3 | 3 | 1 | 2 | 2 |
| 2 (#2141) | 150 | 10 Feb 2029 | 29 | 0 | 10 | 4 | 1 | 6 | 8 |
| 3 (#2142) | 220 | 10 Mar 2029 | 19 | 4 | 2 | 1 | 8 | 3 | 1 |
| 4 (#2143) | 250 | 14 Apr 2029 | 25 | 8 | 5 | 4 | 2 | 4 | 2 |
| 5 (#2144) | 315 | 12 May 2029 | 22 | 6 | 2 | 4 | 1 | 7 | 2 |
| 6 (#2145) | 500 | 9 Jun 2029 | 35 | 6 | 3 | 15 | 1 | 4 | 6 |
| **All** | | | **152** | **35** | **25** | **31** | **14** | **26** | **21** |

## Every line

| Check | Item | Guests | Real answer (staff) | Bot answer (Excel) | Result | Why |
|---|---|---|---|---|---|---|
| 1 | Vegetable Pakora (RS-30%) | 100 | 2 Full Trays Veggies | 2 Full Trays Vegetable | Same | Matches the Excel |
| 1 | Shrimp Dynamite (RS-30%) | 100 | 1 Full 1 Medium Tray (250 Pcs) | 4 Full Trays Shrimp (28 Lb) 400 Pcs | Bot higher | Excel amount; staff sent less: no other same-kind dish, small event |
| 1 | Chicken Shawarma Bites (RS-30%) | 100 | 200 Pcs Mini Naan (10 Pack) | 1 Full Tray Mini Naan 200 Pcs | Different unit | Staff counted cases; Excel has trays + case size |
| 1 | Mutton Hyderabadi Biryani (RS-30%) | 100 | 4 Full Trays (25 Lbs) | 4 Full Trays (20 Lb) | Same | Matches the Excel |
| 1 | Honey Butter Sandwich (Mos) (RS-30%) | 100 | 5 Medium Trays mini buns (Mos) | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 1 | Chicken Malai Boti (RS-30%) | 100 | 3 Full Trays (45 Lbs) | 3 Medium & 1 Small Tray (35 Lb) | Bot lower | Staff sent more than the Excel |
| 1 | Beef Seekh kabab (RS-30%) | 100 | 2 Full Trays (30 Lbs) 160 X 2 Pcs | 2 Medium & 1 Small Tray (22 Lb) 120 Pcs | Close (within 1/3 tray) | Matches the Excel |
| 1 | Tandoori Naan (RS-30%) | 100 | 3 Full Trays (70 Dough) 70 X 4 Pc | 4 Full Trays (87 Dough) (0.7 Cs) | Bot higher | Excel amount; staff sent less: 3 dishes of the same kind (Bread) |
| 1 | Garlic Naan (RS-30%) | 100 | 2 Full Trays (50 Dough) | 4 Full Trays (87 Dough) (1.4 Cs) | Bot higher | Excel amount; staff sent less: 3 dishes of the same kind (Bread) |
| 1 | Bagary Began | 100 | 1 Medium Tray | 1 Medium Tray | Same | Matches the Excel |
| 1 | Raita | 100 | 3 QT | 3 QT | Same | Matches the Excel |
| 1 | Garden Salad | 100 | 2 Full Tray | 2 Full Trays | Same | Matches the Excel |
| 1 | Cilantro Chatnee | 100 | 2 QT | 2 QT | Same | Matches the Excel |
| 1 | Tamarind Chatnee | 100 | 2 QT | 2 QT | Same | Matches the Excel |
| 1 | Plain Basmati Rice | 7 | 1 Small Tray | 1 Small Tray | Same | Matches the Excel |
| 1 | Palak Paneer - (RS-30%) | 7 | 1 Small Tray | 1 Small Tray | Same | Matches the Excel |
| 1 | Ghobi Manchurian - (RS-30%) | 7 | 1 Small Tray | 1 Small Tray Ghobi | Same | Matches the Excel |
| 1 | Malai Kofta - (RS-30%) | 7 | 1 Qt Sauce | 1 Small Tray Malai Kofta Sauce | Different unit | Very small count: staff used Oz or orders |
| 1 | Assorted Naan | 7 | 1 Small Tray | 1 Small Tray (7 Dough) | Same | Matches the Excel |
| 1 | Mango Sago | 100 | 1 Full & 1 Medium Tray | 2 Full Trays | Close (within 1/3 tray) | Matches the Excel |
| 1 | Rabri Kheer | 100 | 1 Full & 1 Medium Tray | 2 Full Trays | Close (within 1/3 tray) | Matches the Excel |
| 1 | Chocolate Fountain | 100 | O/S | - | Not in food table | Outsourced (O/S), not cooked |
| 2 | Channa Papdi Chaat - (Platted) | 150 | 2 Full Trays  | 3 Full & 1 Medium Tray | Bot higher | Excel amount; staff sent less: no other same-kind dish, small event |
| 2 | Shrimp Dynamite (Platted) | 150 | 3 Full Trays (300 Pcs) | 6 Full Trays Shrimp (42 Lb) 600 Pcs | Bot higher | Excel amount; staff sent less: no other same-kind dish, small event |
| 2 | Pani Puri Pipettes | 150 | 11 Pack Pani Puri 550 Pcs | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 2 | Chicken Malai Boti On a Stick | 150 | 4 Full & 1 Small Tray (25 Lb) 220 Pc | 4 Full & 1 Medium Tray (45 Lb) 230 Pcs | Close (within 1/3 tray) | Matches the Excel |
| 2 | Chicken Dehli Style Biryani | 150 | 5 FT --> 7 Insert Pan (30 Lb) | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 2 | Aloo Cholay Tarkari | 150 | 2 FT --> 4 Insert Pan (Cold) | 2.2 FT --> 3 Insert Pan | Close (within 1/3 tray) | Matches the Excel |
| 2 | Suji ka Halwa | 150 | 2 FT --> 4 Insert Pan | 2 Medium Trays | Bot lower | Staff sent more than the Excel |
| 2 | Chicken Peshawarri Karrahi (Boneless) | 150 | 2.5 FT --> 4 Insert Pan (25 Lb) | 2.7 FT --> 4 Insert Pan (25 Lb) | Close (within 1/3 tray) | Matches the Excel |
| 2 | Mutton Kunna Gosht (Premium Cut) | 150 | 2.5 FT --> 4 Insert Pan (25 Lb) | 3.2 FT --> 5 Insert Pan (29 Lb) | Bot higher | Excel amount; staff sent less: no other same-kind dish, small event |
| 2 | Chicken Peri Peri Tikka | 150 | 5 Insert Pan 250 Pc (Cold) | 3 Medium Trays (45 Lb) 240 Pcs | Different unit | Tray size differs: Excel Medium vs staff Full (site picklist) |
| 2 | Peri Peri Sauce | 150 | 3 QT | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 2 | Garlic Sauce | 150 | 3 QT | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 2 | Assorted Naan | 150 | 3 Insert Pan (Cold) | 6.2 FT --> 9 Insert Pan (130 Dough) | Different unit | Other format |
| 2 | Puri Paratha | 150 | 1 Full Tray (40 Dough) 40 X 6 Pc | 6 Full Trays (75 Dough) (7.5 Cs) | Bot higher | Excel amount; staff sent less: 3 dishes of the same kind (Bread) |
| 2 | Fatoush Salad | 150 | 2 Full & 1 Medium Tray Romaine Lettuce | 3 Full Trays Romaine lettuce | Close (within 1/3 tray) | Matches the Excel |
| 2 | Raita | 150 | 1 Medium Tray | 5 QT | Different unit | Excel says QT; staff used trays (big event) |
| 2 | Gajar Achar | 150 | 4 QT | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 2 | Cilantro Chatnee | 150 | 4 QT | 3 QT | Close (within 1/3 tray) | Matches the Excel |
| 2 | Tamarind Chatnee | 150 | 4 QT | 3 QT | Close (within 1/3 tray) | Matches the Excel |
| 2 | Kunna Condiments | 150 | 2 QT Ginger  | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 2 | Garnish | 150 | 1 QT Ginger | 2 QT Ginger | Close (within 1/3 tray) | Matches the Excel |
| 2 | Goat Roasted Leg (Mos) | 150 | please keep it MILD (RS-20%) | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 2 | Grilled Vegetables - (Griddle) | 150 | 1 Full Tray 1/4 Onions | 1 Full & 1 Small Tray | Close (within 1/3 tray) | Matches the Excel |
| 2 | Beef Haleem | 150 | 3.4 FT --> 5 Insert Pan | 3.5 FT --> 5 Insert Pan (11 Lb) | Close (within 1/3 tray) | Matches the Excel |
| 2 | Haleem Condiments | 150 | 1 QT Fried Onion | 2 QT Ginger | Close (within 1/3 tray) | Matches the Excel |
| 2 | Assorted Naan | 150 | 3 Insert Pan (Cold) | 6.2 FT --> 9 Insert Pan (130 Dough) | Different unit | Other format |
| 2 | Jalebi & Malai (Platted) | 150 | 2 Full Trays (16 Lb) (Cold) | 3 QT | Different unit | Excel says QT; staff used trays (big event) |
| 2 | Fruit Carving - Rehan & Zahra | 150 | O/S | - | Not in food table | Outsourced (O/S), not cooked |
| 2 | Malai Falooda | 150 | 6 Cs Malai Kulfa 144 Pc | 19 QT White Malai Syrup | Different unit | Staff counted cases; Excel has trays |
| 3 | Samosa Chaat | 220 | 3 Full Trays Chickpeas Mixture | 3 Full & 1 Medium Tray Chickpeas Mixture | Bot higher | Excel amount; staff sent less: big event (220 guests) |
| 3 | Vegetable Pakora | 220 | 5 Full Trays Vegetables | 4 Full Trays Vegetable | Bot lower | Staff sent more than the Excel |
| 3 | Tandoori Chicken Boti on a Stick (RS 10%) | 220 | 7 Full & 1 Medium Tray (45 Lb) 370 Pc (Mos) | 6 Full & 1 Medium Tray (66 Lb) 330 Pcs | Bot lower | Staff sent more than the Excel |
| 3 | Tandoori Naan | 220 | 10 Full & 1 Medium Tray (Cold) | 9 Full Trays (191 Dough) (1.6 Cs) | Bot lower | Staff sent more than the Excel |
| 3 | Rice Papadum | 220 | 1.5 Cs (Mos) | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 3 | Bagarey Beghan | 220 | 3 Full Trays  (Cold) | 2 Full & 1 Small Tray | Bot lower | Staff sent more than the Excel |
| 3 | Raita | 220 | 1 Full & 1 Small Tray | 7 QT | Different unit | Excel says QT; staff used trays (big event) |
| 3 | Cilantro Chatnee | 220 | 1 Medium Tray | 5 QT | Different unit | Excel says QT; staff used trays (big event) |
| 3 | Tamarind Chatnee | 220 | 1 Medium Tray | 5 QT | Different unit | Excel says QT; staff used trays (big event) |
| 3 | Mutton Hyderabadi Biryani | 210 | 9 Full & 1 Medium Tray (49 Lb) | 8 Full & 1 Medium Tray (42 Lb) | Bot lower | Staff sent more than the Excel |
| 3 | Chicken Makhani | 210 | 5 Full & 1 Small Tray (53 Lb) | 4 Full & 1 Small Tray (43 Lb) | Bot lower | Staff sent more than the Excel |
| 3 | Mutton Peshawari Karrahi | 210 | 5 Full & 1 Small Tray (48 Lb) | 4 Full & 1 Small Tray (38 Lb) | Bot lower | Staff sent more than the Excel |
| 3 | Beef Seekh kabab | 210 | 6 Full Trays (51 Lb) 290 X 2 Pc (Cold) | 5 Medium Trays (46 Lb) 260 Pcs | Bot lower | Staff sent more than the Excel |
| 3 | Jeera Rice | 10 | 1 Medium Tray | 1 Small Tray (2 Lb) | Close (within 1/3 tray) | Matches the Excel |
| 3 | Channa Masala | 10 | 1 Small Tray (Cold) | 1 Small Tray | Same | Matches the Excel |
| 3 | Palak Paneer | 10 | 1 Small Tray (Cold) | 1 Small Tray | Same | Matches the Excel |
| 3 | Tandoori Naan | 10 | 1 Medium Tray (Cold) | 1 Medium Tray (9 Dough) (0.1 Cs) | Same | Matches the Excel |
| 3 | Rasmalai - (Platted) | 220 | 3 Full Trays 260 Pc | 2 Full & 1 Medium Tray | Close (within 1/3 tray) | Matches the Excel |
| 3 | Fruit Slices | 150 | 2 Full Tray Watermelon (Slice)  | 2 Full Trays | Same | Matches the Excel |
| 4 | Punjabi Samosa | 250 | 3.1 Cs 300 Pc | 8 Full & 1 Small Tray 380 Pcs (3.9 Cs) | Different unit | Staff counted cases; Excel has trays + case size |
| 4 | Hand Breaded Shrimp | 250 | 2.5 Cs 600 Pc | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 4 | Mutton Biryani | 250 | 8 Full & 1 Small Tray (42 Lb) | 8 Full & 1 Small Tray (42 Lb) | Same | Matches the Excel |
| 4 | Malai Kofta | 175 | 3 Medium & 1 Small Tray Kofta Sauce | 3 Medium & 1 Small Tray Malai Kofta Sauce | Same | Matches the Excel |
| 4 | Mutton Kunna Gosht | 250 | 4 Full & 1 Small Tray (39 Lb) | 5 Full & 1 Medium Tray (49 Lb) | Bot higher | Excel amount; staff sent less: big event (250 guests) |
| 4 | Chicken Peshawari Karrahi | 250 | 4 Full Trays (36 Lb) | 5 Full Trays (43 Lb) | Bot higher | Excel amount; staff sent less: big event (250 guests) |
| 4 | Chicken Turkish Kabab | 250 | 5 Full Trays (44 Lb) 250 X 2 Pc (Cold) | 5 Medium & 1 Small Tray (55 Lb) 300 Pcs | Bot lower | Staff sent more than the Excel |
| 4 | Fish - Lahori Fried - Catfish | 250 | 4 Full Trays (60 Lbs) | 3 Full & 1 Medium Tray (54 Lb) | Close (within 1/3 tray) | Matches the Excel |
| 4 | Assorted Naan | 250 | 10 Full Trays (Cold) | 10 Full & 1 Small Tray (217 Dough) | Close (within 1/3 tray) | Matches the Excel |
| 4 | Garden Salad | 250 | 5 Full Trays | 5 Full Trays | Same | Matches the Excel |
| 4 | Raita | 250 | 1 Full Tray | 8 QT | Different unit | Excel says QT; staff used trays (big event) |
| 4 | Cilantro Chatnee | 250 | 1 Medium Tray | 5 QT | Different unit | Excel says QT; staff used trays (big event) |
| 4 | Barbecue Chatnee | 250 | 1 Medium Tray | 5 QT | Different unit | Excel says QT; staff used trays (big event) |
| 4 | Vegetable Biryani | 75 | 2 Full & 1 Medium Tray | 2 Full & 1 Small Tray | Close (within 1/3 tray) | Matches the Excel |
| 4 | Ghobi Manchurian | 75 | 1 Full & 1 Mediuml Tray Cauliflower (Cold) | 1 Full & 1 Medium Tray Ghobi | Same | Matches the Excel |
| 4 | Paneer Tikka | 75 | 2 Full & 1 Medium Tray (18 Lb) (Mos) | 2 Medium Trays (27 Lb) 210 Pcs (0.7 Cs) | Bot lower | Staff sent more than the Excel |
| 4 | Malai Kofta | 75 | 1 Medium & 1 Small Tray Kofta Sauce | 1 Medium & 1 Small Tray Malai Kofta Sauce | Same | Matches the Excel |
| 4 | Assorted Naan | 75 | 3 Full Trays (Cold) | 3 Full & 1 Small Tray (65 Dough) | Close (within 1/3 tray) | Matches the Excel |
| 4 | Garden Salad | 75 | 1 Full & 1  Medium Tray | 1 Full & 1 Medium Tray | Same | Matches the Excel |
| 4 | Raita | 75 | 2 QT | 3 QT | Close (within 1/3 tray) | Matches the Excel |
| 4 | Cilantro Chatnee | 75 | 2 QT | 2 QT | Same | Matches the Excel |
| 4 | Tamarind Chatnee | 75 | 2 QT | 2 QT | Same | Matches the Excel |
| 4 | Gulab Jamun | 250 | 4 Full Trays 360 Pc | 5 Full Trays 450 Pcs | Bot higher | Excel amount; staff sent less: big event (250 guests) |
| 4 | Rabri | 250 | 4 Full Trays | 5 Full Trays | Bot higher | Excel amount; staff sent less: big event (250 guests) |
| 4 | Fruit Carving ( Aamir & Daphnie) | 250 | O/S | - | Not in food table | Outsourced (O/S), not cooked |
| 5 | Chicken Pakora | 315 | 3 Full & 1 Medium Tray Chicken (54 Lbs) | 4 Full & 1 Medium Tray Chicken (67 Lb) | Bot higher | Excel amount; staff sent less: big event (315 guests) |
| 5 | Shrimp Tempura | 315 | 7 Cs 840 Pcs | 9 Full & 1 Medium Tray (67 Lb) 950 Pcs (7.6 Cs) | Different unit | Staff counted cases; Excel has trays + case size |
| 5 | Mutton Sindhi Biryani | 315 | 10 Full & 1 Medium Tray (53 Lbs) | 10 Full & 1 Medium Tray (53 Lb) | Same | Matches the Excel |
| 5 | Malai Kofta | 315 | 6 Medium & 1 Small Tray Kofta Sauce (Cold) | 6 Medium & 1 Small Tray Malai Kofta Sauce | Same | Matches the Excel |
| 5 | Mutton Peshawari Karrahi | 315 | 6 Full & 1 Medium Tray (60 Lb) | 6 Full & 1 Small Tray (56 Lb) | Close (within 1/3 tray) | Matches the Excel |
| 5 | Chicken Malai Boti | 315 | 9 Medium Trays (90 Lb) (Cold) | 11 Medium & 1 Small Tray (111 Lb) | Bot higher | Excel amount; staff sent less: 2 dishes of the same kind (Bbq), big event (315 guests) |
| 5 | Beef Seekh kabab | 315 | 6 Full & 1 Small Tray (56 Lb) 320 X 2 Pc (Cold) | 7 Medium Trays (69 Lb) 380 Pcs | Bot lower | Staff sent more than the Excel |
| 5 | Assorted Naan | 315 | 12 Full & 1 Small Tray (Cold) | 13 Full Trays (273 Dough) | Bot higher | Excel amount; staff sent less: 2 dishes of the same kind (Bread), big event (315 guests) |
| 5 | Garden Salad | 315 | 6 Full Tray | 6 Full & 1 Small Tray | Close (within 1/3 tray) | Matches the Excel |
| 5 | Raita | 315 | 1 Full & 1 Small Tray | 10 QT | Different unit | Excel says QT; staff used trays (big event) |
| 5 | Cilantro Chatnee | 315 | 1 Full Tray | 7 QT | Different unit | Excel says QT; staff used trays (big event) |
| 5 | Tamarind Chatnee | 315 | 1 Full Tray | 7 QT | Different unit | Excel says QT; staff used trays (big event) |
| 5 | Vegetable Lo Mein | 5 | 1 Small Tray  | 1 Small Tray Lo Mein Noodles | Same | Matches the Excel |
| 5 | Aloo Palak | 5 | 1 Small Tray (Cold) | 1 Small Tray | Same | Matches the Excel |
| 5 | Malai Kofta | 5 | 1 Small Tray (Cold) | 1 Small Tray Malai Kofta Sauce | Same | Matches the Excel |
| 5 | Assorted Naan | 5 | 1 Small Tray (Cold) | 1 Small Tray (5 Dough) | Same | Matches the Excel |
| 5 | Garden Salad | 5 | 2 Order | 1 Small Tray | Different unit | Very small count: staff used Oz or orders |
| 5 | Raita | 5 | 16 Oz | 1 QT | Different unit | Very small count: staff used Oz or orders |
| 5 | Cilantro Chatnee | 5 | 12 Oz | 1 QT | Different unit | Very small count: staff used Oz or orders |
| 5 | Rabri Kheer - (Platted) | 315 | 4 Full Trays | 6 Full & 1 Small Tray | Bot higher | Excel amount; staff sent less: big event (315 guests) |
| 5 | Custard Cups | 315 | Coffee Crunch (100) Pcs | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 5 | Fruit Carving - Omar & Safiya | 315 | 3 Tiers  (Omar & Safiya) | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 6 | Bun Kabab | 510 | 17 Medium Trays  (408 Pcs) (Cold) | 32 Full Trays 770 Pcs | Bot higher | Excel amount; staff sent less: big event (510 guests) |
| 6 | Dahi Bada Chaat (Platted) | 510 | 6 Full & 1 Medium Tray | 10 Full & 1 Small Tray | Bot higher | Excel amount; staff sent less: big event (510 guests) |
| 6 | Qeema Samosa | 510 | 6 Full & 1 Medium Trays 660 Pc | 9 Full & 1 Small Tray 920 Pcs | Bot higher | Excel amount; staff sent less: big event (510 guests) |
| 6 | Lahori Fried Fish (Griddle) | 510 | 5 Full Trays (77 Lb) | 8 Full Trays (120 Lb) | Bot higher | Excel amount; staff sent less: big event (510 guests) |
| 6 | Chicken Shashlik (Griddle) | 510 | 13 Full Trays (78 Lb) 650 Pc | 24 Medium & 1 Small Tray (147 Lb) 1230 Pcs | Bot higher | Excel amount; staff sent less: 4 dishes of the same kind (Bbq), big event (510 guests) |
| 6 | Veal Biryani | 475 | Add Aloo | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 6 | Malai Kofta | 475 | 8.5 MT --> 9 Vacuum Seal Kofta Sauce (Cold) | 9 Medium & 1 Small Tray Malai Kofta Sauce | Bot higher | Excel amount; staff sent less: 2 dishes of the same kind (Vegetable Curry), big event (475 guests) |
| 6 | Mutton Kunna Gosht | 475 | 6.9 FT --> 12 Vacuum Seal (62 Lb) (Cold) | 10.2 FT --> 17 Vacuum Seal (92 Lb) (Cold) | Bot higher | Excel amount; staff sent less: big event (475 guests) |
| 6 | Chicken Peshawari Karahi | 475 | 6.6 FT --> 11 Vacuum Seal (60 Lb) (Cold) | 9.2 FT --> 16 Vacuum Seal (84 Lb) (Cold) | Bot higher | Excel amount; staff sent less: big event (475 guests) |
| 6 | Peri Peri Chicken Tikka (RS 20%) | 475 | 11 Full Trays 550 Pc (Cold) | 14 Full Trays 680 Pcs | Bot higher | Excel amount; staff sent less: big event (475 guests) |
| 6 | Beef Chapli Kabab | 475 | 10 Full & 1 Medium Tray (42 Lb) 520 Pc | 16 Full Trays (238 Lb) 720 Pcs | Bot higher | Excel amount; staff sent less: 4 dishes of the same kind (Bbq), big event (475 guests) |
| 6 | Assorted Naan | 475 | 17 Full Trays (Cold) | 19 Full & 1 Medium Tray (412 Dough) | Bot higher | Excel amount; staff sent less: 2 dishes of the same kind (Bread), big event (475 guests) |
| 6 | Garden Salad | 475 | 8 Full & 1 Medium Tray | 9 Full & 1 Medium Tray | Bot higher | Excel amount; staff sent less: big event (475 guests) |
| 6 | Raita | 475 | 2 Full Trays | 15 QT | Different unit | Excel says QT; staff used trays (big event) |
| 6 | Cilantro Chatnee | 475 | 1 Full & 1 Small Tray | 10 QT | Different unit | Excel says QT; staff used trays (big event) |
| 6 | Tamarind Chatnee | 475 | 1 Full & 1 Small Tray | 10 QT | Different unit | Excel says QT; staff used trays (big event) |
| 6 | Beef Brisket | 475 | 9 Full Trays (134 Lb)  | 15 Full Trays (134 Lb) | Bot higher | Excel amount; staff sent less: 4 dishes of the same kind (Bbq), big event (475 guests) |
| 6 | Grilled Asparagus | 475 | 7 Full Trays Asparagus (MOS) | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 6 | Roasted Potatoes | 475 | 6 Full Trays (MOS) | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 6 | Russian Salad | 475 | 8 Full & 1 Medium Tray | 5 Full & 1 Small Tray | Bot lower | Staff sent more than the Excel |
| 6 | Jeera Rice | 35 | 1 FT -- 2 Vacuum Seal (Cold) | 1.1 FT --> 2 Vacuum Seal (6 Lb) (Cold) | Close (within 1/3 tray) | Matches the Excel |
| 6 | Malai Kofta | 35 | 1 MT --> 1 Vacuum Seal Kofta Sauce (Cold) | 1 Medium Tray Malai Kofta Sauce | Same | Matches the Excel |
| 6 | Ghobi Manchurian | 35 | 1 Full Tray Cauliflower (Cold) | 1 Full Tray Ghobi | Same | Matches the Excel |
| 6 | Paneer Tikka | 35 | 1 Full Tray (7 Lb) (Mos) | 1 Medium Tray (13 Lb) 100 Pcs (0.3 Cs) | Close (within 1/3 tray) | Matches the Excel |
| 6 | Assorted Naan | 35 | 1 Full & 1 Medium Tray (Cold) | 1 Full & 1 Medium Tray (31 Dough) | Same | Matches the Excel |
| 6 | Garden Salad | 35 | 1 Full Tray | 1 Full Tray | Same | Matches the Excel |
| 6 | Raita | 35 | 1 QT | 2 QT | Close (within 1/3 tray) | Matches the Excel |
| 6 | Cilantro Chatnee | 35 | 1 QT | 1 QT | Same | Matches the Excel |
| 6 | Tamarind Chatnee | 35 | 1 QT | 1 QT | Same | Matches the Excel |
| 6 | Pappad | 35 | 5 Pkts | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 6 | Fruit Table | 510 | 4 Full Tray Watermelon (Cube) | 5 Full & 1 Small Tray | Bot higher | Excel amount; staff sent less: big event (510 guests) |
| 6 | Halwa Trio (Griddle) | 510 | 4 Full Trays Gajer Halwa (Cold) | 4 Full & 1 Medium Tray | Bot higher | Excel amount; staff sent less: big event (510 guests) |
| 6 | Shahi Tukray | 510 | 7 Full Trays (Cold) | - | Not in food table | Name not in the Excel (e.g. '(Mos)' spelling or a new dish) |
| 6 | Malai Falooda | 510 | 18 Cs Malai Kulfa 432 Pc | 64 QT White Malai Syrup | Different unit | Staff counted cases; Excel has trays |
| 6 | Sweet Paan | 500 | O/S | - | Not in food table | Outsourced (O/S), not cooked |

## Excel rows checked against the site (2026-12-11)

Every Excel row with a tray amount (347) was compared with the site's picklist template at 100 guests and the median of past staff lines.

Read differently from the Excel's formula (the tray size H decides):
- 33 rows: G = F without ÷16, but H is lb per container (sauces, garnish at 2 lb per QT): ÷16 is used.
- 21 rows: E says oz but G = F and H is ounces or pieces per container (Seekh, Bihari Kabab, Shawarma): no ÷16.
- 4 rows: E says pc but G ÷16 and H is lb: ounces. 8 rows: G ÷16 but E says pc and H is pieces: no ÷16.
- 2 rows: E says oz and G ÷16, but H (90, 60 per Full Tray) can only be pieces: Gulab Jamun 1290, Fried Banana Spring Rolls 1354.
- 40 bread rows: H (60-75 per tray) is pieces per tray, as the picklists show; G (÷3, ÷4) is the dough count shown as "(87 Dough)". Assorted Naan (H 20-21) stays dough per tray.

Left for the owner (Excel and the site's picklist disagree by more than 2x):

| Rows | Item | Excel at 100 guests | Site picklist at 100 guests |
|---|---|---|---|
| 629-631, 1096 | Chicken Tikka, Bihari Tikka, Peri Peri Tikka | 160 pcs, 80 per Medium Tray = 2 Medium Trays | 3 Full Trays 160 Pcs |
| 614-616 | Tilapia, Catfish | 30 lb, 10 lb per Medium Tray = 3 Medium Trays | 4 Full & 1 Small Tray (30 Lbs) |
| 509, 1205 | Chicken Boneless Karahi | 4.2 oz = 26 lb, 2 Full Trays | 4 Full 1 Medium Tray (50 lbs) |
| 708, 1118 | Russian Salad | 2.2 / 3.2 oz, 1-2 Full Trays | 4 Full Trays |
| 722, 1133 | Bagary Began | 1.2 oz, 1 Medium Tray | 1 Full & 1 Medium Tray |
| 120 | Beef Mini Seekh Kabab (butler) | 3 Full Trays | staff about 1 Full Tray |
