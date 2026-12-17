# Hennepin County Construction Tracker

Interactive map tracking 123+ construction projects across Hennepin County, MN.

**Live site:** [https://YOUR-USERNAME.github.io/hennepin-construction-map/](https://YOUR-USERNAME.github.io/hennepin-construction-map/)

## Features

- Interactive Leaflet.js heatmap with 123 construction projects
- Filter by neighborhood, company, property owner, status, and type
- Full-text search across all project data
- Drawing tools to mark job site perimeters and access roads
- Slide-out detail panel for each project
- CSV export of filtered results
- Add new sites (saved to browser localStorage)
- Multiple base map layers (OSM Streets, Stadia Dark, Topo)

## Deploy to GitHub Pages

1. Create a new repository on GitHub
2. Push this folder:

```bash
cd hennepin-construction-map
git init
git add .
git commit -m "Initial commit - Hennepin County Construction Tracker"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/hennepin-construction-map.git
git push -u origin main
```

3. Go to **Settings → Pages** in your GitHub repo
4. Under **Source**, select **Deploy from a branch**
5. Choose **main** branch and **/ (root)** folder
6. Click **Save** — your site will be live in ~1 minute

## File Structure

```
hennepin-construction-map/
├── index.html          # Main page
├── css/
│   └── style.css       # All styles
├── js/
│   ├── sites.js        # 123 construction project records
│   └── app.js          # Map logic, filters, detail panel
└── README.md
```

## Updating Project Data

Edit `js/sites.js` to add, remove, or update construction projects. Each site object has:

```js
{
  name: "Project Name",
  address: "Full address",
  lat: 44.9488,
  lng: -93.2472,
  neighborhood: "South Minneapolis",
  type: "Road/Infrastructure",   // or Residential, Commercial, Mixed-Use, Transit, etc.
  status: "Active",              // Active, Planned, On Hold, Completed, Stalled, Demolished
  company: "Construction Co.",
  siteOwner: "Property Owner",
  value: 15000000,               // estimated dollar value
  notes: "Project details..."
}
```

## No API Keys Required

All map tiles use free, open-source providers (OpenStreetMap, Stadia, OpenTopoMap). No API keys or backend server needed.

## License

Data sourced from public records (Hennepin County, City of Minneapolis, MnDOT, MN Housing).
