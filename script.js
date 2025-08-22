class LoLDataAnalyzer {
  constructor() {
    this.rawData = [];
    this.filteredData = [];
    this.headers = [];
    this.initializeEventListeners();
  }

  initializeEventListeners() {
    document
      .getElementById("loadData")
      .addEventListener("click", () => this.loadCSVFile());
    document
      .getElementById("applyFilters")
      .addEventListener("click", () => this.applyFilters());
    document
      .getElementById("resetFilters")
      .addEventListener("click", () => this.resetFilters());
    document
      .getElementById("comparePeriods")
      .addEventListener("click", () => this.comparePeriods());
  }

  async loadCSVFile() {
    const fileInput = document.getElementById("csvFile");
    const file = fileInput.files[0];

    if (!file) {
      this.showError("Please select a CSV file first");
      return;
    }

    try {
      const text = await file.text();
      this.parseCSV(text);
      this.populateFilters();
      this.applyFilters();
    } catch (error) {
      this.showError("Error loading file: " + error.message);
    }
  }

  parseCSV(csvText) {
    const lines = csvText.split("\n");
    this.headers = this.parseCSVLine(lines[0]);

    this.rawData = [];
    this.matches = [];

    for (let i = 1; i < lines.length; i += 12) {
      if (i + 11 < lines.length) {
        const matchLines = lines.slice(i, i + 12);
        const match = this.processMatch(matchLines);
        if (match) {
          this.matches.push(match);
          match.players.forEach((player) => {
            this.rawData.push(player);
          });
          this.rawData.push(match.team1);
          this.rawData.push(match.team2);
        }
      }
    }

    console.log(
      `Loaded ${this.matches.length} matches (${this.rawData.length} total rows)`
    );
  }

  processMatch(matchLines) {
    const match = {
      players: [],
      team1: null,
      team2: null,
      matchId: null,
    };

    for (let i = 0; i < 10; i++) {
      const values = this.parseCSVLine(matchLines[i]);
      if (values.length === this.headers.length) {
        const row = {};
        this.headers.forEach((header, index) => {
          row[header] = values[index];
        });

        row.matchIndex = Math.floor(i / 12);
        row.playerIndex = i;
        row.isPlayer = true;

        match.players.push(row);

        if (i === 0) {
          match.matchId = row.matchid || row.match_id || row.MatchID || i;
        }
      }
    }

    for (let i = 10; i < 12; i++) {
      const values = this.parseCSVLine(matchLines[i]);
      if (values.length === this.headers.length) {
        const row = {};
        this.headers.forEach((header, index) => {
          row[header] = values[index];
        });

        row.matchIndex = Math.floor(i / 12);
        row.teamIndex = i - 10;
        row.isTeam = true;

        if (i === 10) {
          match.team1 = row;
        } else {
          match.team2 = row;
        }
      }
    }

    return match;
  }

  parseCSVLine(line) {
    const result = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === "," && !inQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }

    result.push(current.trim());
    return result;
  }

  populateFilters() {
    const teams = [
      ...new Set(
        this.rawData
          .filter((row) => row.isTeam)
          .map(
            (row) =>
              row.teamname || row.Team || row["team"] || row.name || row.Name
          )
          .filter(Boolean)
      ),
    ];

    const champions = [
      ...new Set(
        this.rawData
          .filter((row) => row.isPlayer)
          .map((row) => row.champion || row.Champion || row["champion"])
          .filter(Boolean)
      ),
    ];

    const teamSelect = document.getElementById("teamFilter");
    const championSelect = document.getElementById("championFilter");
    const comparisonTeamSelect = document.getElementById(
      "comparisonTeamFilter"
    );

    teamSelect.innerHTML = '<option value="">All teams</option>';
    comparisonTeamSelect.innerHTML = '<option value="">All teams</option>';
    teams.sort().forEach((team) => {
      const option = document.createElement("option");
      option.value = team;
      option.textContent = team;
      teamSelect.appendChild(option);

      const comparisonOption = document.createElement("option");
      comparisonOption.value = team;
      comparisonOption.textContent = team;
      comparisonTeamSelect.appendChild(comparisonOption);
    });

    championSelect.innerHTML = '<option value="">All champions</option>';
    champions.sort().forEach((champion) => {
      const option = document.createElement("option");
      option.value = champion;
      option.textContent = champion;
      championSelect.appendChild(option);
    });
  }

  applyFilters() {
    if (this.rawData.length === 0) {
      this.showError("No data loaded. Please load a CSV file first.");
      return;
    }

    const dateStart = document.getElementById("dateStart").value;
    const dateEnd = document.getElementById("dateEnd").value;
    const teamFilter = document.getElementById("teamFilter").value;
    const championFilter = document.getElementById("championFilter").value;

    const filteredMatches = this.matches.filter((match) => {
      let matchValid = true;

      if (dateStart || dateEnd) {
        const matchDate = this.getDateFromRow(match.players[0]);
        if (dateStart && matchDate && matchDate < new Date(dateStart)) {
          matchValid = false;
        }
        if (dateEnd && matchDate && matchDate > new Date(dateEnd)) {
          matchValid = false;
        }
      }

      if (teamFilter) {
        const team1Name =
          match.team1?.teamname ||
          match.team1?.Team ||
          match.team1?.team ||
          match.team1?.name ||
          match.team1?.Name;
        const team2Name =
          match.team2?.teamname ||
          match.team2?.Team ||
          match.team2?.team ||
          match.team2?.name ||
          match.team2?.Name;
        if (team1Name !== teamFilter && team2Name !== teamFilter) {
          matchValid = false;
        }
      }

      if (championFilter) {
        const hasChampion = match.players.some((player) => {
          const champion =
            player.champion || player.Champion || player["champion"];
          return champion === championFilter;
        });
        if (!hasChampion) {
          matchValid = false;
        }
      }

      return matchValid;
    });

    this.filteredData = [];
    filteredMatches.forEach((match) => {
      if (teamFilter) {
        const team1Name =
          match.team1?.teamname ||
          match.team1?.Team ||
          match.team1?.team ||
          match.team1?.name ||
          match.team1?.Name;
        const team2Name =
          match.team2?.teamname ||
          match.team2?.Team ||
          match.team2?.team ||
          match.team2?.name ||
          match.team2?.Name;

        if (team1Name === teamFilter) {
          match.players.slice(0, 5).forEach((player) => {
            this.filteredData.push(player);
          });
          if (match.team1) this.filteredData.push(match.team1);
        } else if (team2Name === teamFilter) {
          match.players.slice(5, 10).forEach((player) => {
            this.filteredData.push(player);
          });
          if (match.team2) this.filteredData.push(match.team2);
        }
      } else {
        match.players.forEach((player) => {
          this.filteredData.push(player);
        });
        if (match.team1) this.filteredData.push(match.team1);
        if (match.team2) this.filteredData.push(match.team2);
      }
    });

    this.displayResults();
  }

  getDateFromRow(row) {
    const dateFields = [
      "date",
      "Date",
      "game_date",
      "GameDate",
      "match_date",
      "MatchDate",
    ];
    for (const field of dateFields) {
      if (row[field]) {
        const date = new Date(row[field]);
        if (!isNaN(date.getTime())) {
          return date;
        }
      }
    }
    return null;
  }

  resetFilters() {
    document.getElementById("dateStart").value = "";
    document.getElementById("dateEnd").value = "";
    document.getElementById("teamFilter").value = "";
    document.getElementById("championFilter").value = "";

    this.filteredData = [];
    this.matches.forEach((match) => {
      match.players.forEach((player) => {
        this.filteredData.push(player);
      });
      if (match.team1) this.filteredData.push(match.team1);
      if (match.team2) this.filteredData.push(match.team2);
    });

    this.displayResults();
  }

  displayResults() {
    document.querySelector(".results").style.display = "block";

    this.displayTopPicks();
    this.displayGeneralStats();
    this.displayDataTable();
  }

  displayTopPicks() {
    const championCounts = {};
    const championStats = {};
    const teamFilter = document.getElementById("teamFilter").value;
    const dateStart = document.getElementById("dateStart").value;
    const dateEnd = document.getElementById("dateEnd").value;
    const championFilter = document.getElementById("championFilter").value;

    const filteredMatches = this.matches.filter((match) => {
      let matchValid = true;

      if (dateStart || dateEnd) {
        const matchDate = this.getDateFromRow(match.players[0]);
        if (dateStart && matchDate && matchDate < new Date(dateStart)) {
          matchValid = false;
        }
        if (dateEnd && matchDate && matchDate > new Date(dateEnd)) {
          matchValid = false;
        }
      }

      if (teamFilter) {
        const team1Name =
          match.team1?.teamname ||
          match.team1?.Team ||
          match.team1?.team ||
          match.team1?.name ||
          match.team1?.Name;
        const team2Name =
          match.team2?.teamname ||
          match.team2?.Team ||
          match.team2?.team ||
          match.team2?.name ||
          match.team2?.Name;
        if (team1Name !== teamFilter && team2Name !== teamFilter) {
          matchValid = false;
        }
      }

      if (championFilter) {
        const hasChampion = match.players.some((player) => {
          const champion =
            player.champion || player.Champion || player["champion"];
          return champion === championFilter;
        });
        if (!hasChampion) {
          matchValid = false;
        }
      }

      return matchValid;
    });

    this.filteredData
      .filter((row) => row.isPlayer)
      .forEach((row) => {
        const champion = row.champion || row.Champion || row["champion"];
        if (champion) {
          championCounts[champion] = (championCounts[champion] || 0) + 1;
        }
      });

    filteredMatches.forEach((match) => {
      const team1Won = this.determineTeamWin(match, 1);
      const team2Won = this.determineTeamWin(match, 2);

      const team1Name =
        match.team1?.teamname ||
        match.team1?.Team ||
        match.team1?.team ||
        match.team1?.name ||
        match.team1?.Name;
      const team2Name =
        match.team2?.teamname ||
        match.team2?.Team ||
        match.team2?.team ||
        match.team2?.name ||
        match.team2?.Name;

      match.players.forEach((player) => {
        const champion =
          player.champion || player.Champion || player["champion"];
        if (champion) {
          if (teamFilter) {
            const playerTeam = player.playerIndex < 5 ? 1 : 2;
            const playerTeamName = playerTeam === 1 ? team1Name : team2Name;

            if (playerTeamName !== teamFilter) {
              return;
            }
          }

          if (!championStats[champion]) {
            championStats[champion] = { wins: 0, total: 0 };
          }

          championStats[champion].total++;

          const playerTeam = player.playerIndex < 5 ? 1 : 2;
          const playerWon = playerTeam === 1 ? team1Won : team2Won;

          if (playerWon) {
            championStats[champion].wins++;
          }
        }
      });
    });

    const topPicks = Object.entries(championCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 20);

    const container = document.getElementById("topPicks");
    container.innerHTML = "";

    topPicks.forEach(([champion, count]) => {
      const item = document.createElement("div");
      item.className = "stat-item";

      const stats = championStats[champion];
      let winRateText = "";
      if (stats && stats.total > 0) {
        const winRate = ((stats.wins / stats.total) * 100).toFixed(1);
        const winRateClass = this.getWinRateClass(parseFloat(winRate));
        winRateText = ` - <span class="win-rate ${winRateClass}">${winRate}% WR</span>`;
      }

      item.innerHTML = `
                <span class="stat-name">${champion}</span>
                <span class="stat-value">${count} picks${winRateText}</span>
            `;
      container.appendChild(item);
    });
  }

  determineTeamWin(match, teamNumber) {
    const teamRow = teamNumber === 1 ? match.team1 : match.team2;

    if (teamRow) {
      const result =
        teamRow.result ||
        teamRow.Result ||
        teamRow["result"] ||
        teamRow.win ||
        teamRow.Win;
      return this.isWin(result);
    }

    const isBlueTeam = teamNumber === 1;
    const blueWon = this.matches.some((m) => {
      const blueWin = m.blue_win || m.BlueWin || m["blue_win"];
      return blueWin === "1" || blueWin === "true";
    });

    return isBlueTeam ? blueWon : !blueWon;
  }

  isWin(result) {
    if (!result) return false;
    const resultStr = result.toString().toLowerCase();
    return (
      resultStr.includes("win") ||
      resultStr.includes("victory") ||
      resultStr === "1" ||
      resultStr === "true"
    );
  }

  getWinRateClass(winRate) {
    if (winRate >= 60) return "high";
    if (winRate >= 45) return "medium";
    return "low";
  }

  displayGeneralStats() {
    const dateStart = document.getElementById("dateStart").value;
    const dateEnd = document.getElementById("dateEnd").value;
    const teamFilter = document.getElementById("teamFilter").value;
    const championFilter = document.getElementById("championFilter").value;

    const filteredMatches = this.matches.filter((match) => {
      let matchValid = true;

      if (dateStart || dateEnd) {
        const matchDate = this.getDateFromRow(match.players[0]);
        if (dateStart && matchDate && matchDate < new Date(dateStart)) {
          matchValid = false;
        }
        if (dateEnd && matchDate && matchDate > new Date(dateEnd)) {
          matchValid = false;
        }
      }

      if (teamFilter) {
        const team1Name =
          match.team1?.teamname ||
          match.team1?.Team ||
          match.team1?.team ||
          match.team1?.name ||
          match.team1?.Name;
        const team2Name =
          match.team2?.teamname ||
          match.team2?.Team ||
          match.team2?.team ||
          match.team2?.name ||
          match.team2?.Name;
        if (team1Name !== teamFilter && team2Name !== teamFilter) {
          matchValid = false;
        }
      }

      if (championFilter) {
        const hasChampion = match.players.some((player) => {
          const champion =
            player.champion || player.Champion || player["champion"];
          return champion === championFilter;
        });
        if (!hasChampion) {
          matchValid = false;
        }
      }

      return matchValid;
    });

    const totalMatches = filteredMatches.length;
    const totalPlayerRows = this.filteredData.filter(
      (row) => row.isPlayer
    ).length;
    const totalTeamRows = this.filteredData.filter((row) => row.isTeam).length;

    const uniqueTeams = new Set(
      this.filteredData
        .filter((row) => row.isTeam)
        .map(
          (row) =>
            row.teamname || row.Team || row["team"] || row.name || row.Name
        )
        .filter(Boolean)
    ).size;

    const uniqueChampions = new Set(
      this.filteredData
        .filter((row) => row.isPlayer)
        .map((row) => row.champion || row.Champion || row["champion"])
        .filter(Boolean)
    ).size;

    let totalWins = 0;
    let totalGames = 0;

    if (teamFilter) {
      filteredMatches.forEach((match) => {
        const team1Name =
          match.team1?.teamname ||
          match.team1?.Team ||
          match.team1?.team ||
          match.team1?.name ||
          match.team1?.Name;
        const team2Name =
          match.team2?.teamname ||
          match.team2?.Team ||
          match.team2?.team ||
          match.team2?.name ||
          match.team2?.Name;

        if (team1Name === teamFilter || team2Name === teamFilter) {
          totalGames++;
          const team1Won = this.determineTeamWin(match, 1);
          const selectedTeamWon =
            (team1Name === teamFilter && team1Won) ||
            (team2Name === teamFilter && !team1Won);
          if (selectedTeamWon) {
            totalWins++;
          }
        }
      });
    } else {
      filteredMatches.forEach((match) => {
        const team1Won = this.determineTeamWin(match, 1);
        if (team1Won) totalWins++;
      });
      totalGames = totalMatches;
    }

    const winRate =
      totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : 0;
    const winRateLabel = teamFilter
      ? `${teamFilter} Win Rate`
      : "Team 1 Win Rate";

    const container = document.getElementById("generalStats");
    container.innerHTML = `
            <div class="stat-item">
                <span class="stat-name">Filtered Matches</span>
                <span class="stat-value">${totalMatches}</span>
            </div>
            <div class="stat-item">
                <span class="stat-name">Player Entries</span>
                <span class="stat-value">${totalPlayerRows}</span>
            </div>
            <div class="stat-item">
                <span class="stat-name">Unique Teams</span>
                <span class="stat-value">${uniqueTeams}</span>
            </div>
            <div class="stat-item">
                <span class="stat-name">Unique Champions</span>
                <span class="stat-value">${uniqueChampions}</span>
            </div>
            <div class="stat-item">
                <span class="stat-name">${winRateLabel}</span>
                <span class="stat-value win-rate ${this.getWinRateClass(
                  parseFloat(winRate)
                )}">${winRate}%</span>
            </div>
        `;
  }

  displayDataTable() {
    const tableHeader = document.getElementById("tableHeader");
    const tableBody = document.getElementById("tableBody");

    tableHeader.innerHTML = "";
    tableBody.innerHTML = "";

    const teamRows = this.filteredData.filter((row) => {
      const position = row.position || row.Position || row["position"];
      return position === "team";
    });

    if (teamRows.length === 0) {
      tableBody.innerHTML =
        '<tr><td colspan="100%">No team data matches the current filters</td></tr>';
      return;
    }

    this.headers.forEach((header) => {
      const th = document.createElement("th");
      th.textContent = header;
      tableHeader.appendChild(th);
    });

    teamRows.slice(0, 100).forEach((row) => {
      const tr = document.createElement("tr");
      this.headers.forEach((header) => {
        const td = document.createElement("td");
        td.textContent = row[header] || "";
        tr.appendChild(td);
      });
      tableBody.appendChild(tr);
    });

    if (teamRows.length > 100) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = this.headers.length;
      td.textContent = `Showing first 100 of ${teamRows.length} team results`;
      td.style.textAlign = "center";
      td.style.fontStyle = "italic";
      td.style.color = "#666";
      tr.appendChild(td);
      tableBody.appendChild(tr);
    }
  }

  comparePeriods() {
    if (this.rawData.length === 0) {
      this.showError("No data loaded. Please load a CSV file first.");
      return;
    }

    const period1Start = document.getElementById("period1Start").value;
    const period1End = document.getElementById("period1End").value;
    const period2Start = document.getElementById("period2Start").value;
    const period2End = document.getElementById("period2End").value;
    const teamFilter = document.getElementById("comparisonTeamFilter").value;

    if (!period1Start || !period1End || !period2Start || !period2End) {
      this.showError("Please fill in all date fields for both periods.");
      return;
    }

    const period1Data = this.getChampionStatsForPeriod(
      period1Start,
      period1End,
      teamFilter
    );

    const period2Data = this.getChampionStatsForPeriod(
      period2Start,
      period2End,
      teamFilter
    );

    this.displayComparisonResults(period1Data, period2Data);
  }

  getChampionStatsForPeriod(startDate, endDate, teamFilter) {
    const championCounts = {};
    const championStats = {};

    const filteredMatches = this.matches.filter((match) => {
      const matchDate = this.getDateFromRow(match.players[0]);
      if (!matchDate) return false;

      const date = new Date(matchDate);
      const start = new Date(startDate);
      const end = new Date(endDate);

      return date >= start && date <= end;
    });

    filteredMatches.forEach((match) => {
      const team1Won = this.determineTeamWin(match, 1);
      const team2Won = this.determineTeamWin(match, 2);

      const team1Name =
        match.team1?.teamname ||
        match.team1?.Team ||
        match.team1?.team ||
        match.team1?.name ||
        match.team1?.Name;
      const team2Name =
        match.team2?.teamname ||
        match.team2?.Team ||
        match.team2?.team ||
        match.team2?.name ||
        match.team2?.Name;

      match.players.forEach((player) => {
        const champion =
          player.champion || player.Champion || player["champion"];
        if (champion) {
          if (teamFilter) {
            const playerTeam = player.playerIndex < 5 ? 1 : 2;
            const playerTeamName = playerTeam === 1 ? team1Name : team2Name;

            if (playerTeamName !== teamFilter) {
              return;
            }
          }

          championCounts[champion] = (championCounts[champion] || 0) + 1;

          if (!championStats[champion]) {
            championStats[champion] = { wins: 0, total: 0 };
          }

          championStats[champion].total++;

          const playerTeam = player.playerIndex < 5 ? 1 : 2;
          const playerWon = playerTeam === 1 ? team1Won : team2Won;

          if (playerWon) {
            championStats[champion].wins++;
          }
        }
      });
    });

    const combinedData = Object.keys(championCounts).map((champion) => ({
      champion,
      picks: championCounts[champion],
      stats: championStats[champion] || { wins: 0, total: 0 },
    }));

    return combinedData.sort((a, b) => b.picks - a.picks).slice(0, 20);
  }

  displayComparisonResults(period1Data, period2Data) {
    const container = document.querySelector(".comparison-results");
    container.style.display = "block";

    const period1Container = document.getElementById("period1Results");
    period1Container.innerHTML = "";

    period1Data.forEach(({ champion, picks, stats }) => {
      const item = document.createElement("div");
      item.className = "stat-item";

      let winRateText = "";
      if (stats.total > 0) {
        const winRate = ((stats.wins / stats.total) * 100).toFixed(1);
        const winRateClass = this.getWinRateClass(parseFloat(winRate));
        winRateText = ` - <span class="win-rate ${winRateClass}">${winRate}% WR</span>`;
      }

      item.innerHTML = `
        <span class="stat-name">${champion}</span>
        <span class="stat-value">${picks} picks${winRateText}</span>
      `;
      period1Container.appendChild(item);
    });

    const period2Container = document.getElementById("period2Results");
    period2Container.innerHTML = "";

    period2Data.forEach(({ champion, picks, stats }) => {
      const item = document.createElement("div");
      item.className = "stat-item";

      let winRateText = "";
      if (stats.total > 0) {
        const winRate = ((stats.wins / stats.total) * 100).toFixed(1);
        const winRateClass = this.getWinRateClass(parseFloat(winRate));
        winRateText = ` - <span class="win-rate ${winRateClass}">${winRate}% WR</span>`;
      }

      item.innerHTML = `
        <span class="stat-name">${champion}</span>
        <span class="stat-value">${picks} picks${winRateText}</span>
      `;
      period2Container.appendChild(item);
    });
  }

  showError(message) {
    const existingError = document.querySelector(".error");
    if (existingError) {
      existingError.remove();
    }

    const error = document.createElement("div");
    error.className = "error";
    error.textContent = message;

    document
      .querySelector(".container")
      .insertBefore(error, document.querySelector(".upload-section"));

    setTimeout(() => {
      error.remove();
    }, 5000);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  new LoLDataAnalyzer();
});
