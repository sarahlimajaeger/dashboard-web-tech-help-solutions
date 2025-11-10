// ====================================================================
// CONECTANDO COM PLANILHA PÚBLICA (CSV)
// ====================================================================

// 1. URL DA SUA PLANILHA PUBLICADA COMO CSV
const CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ__DPILxnOAvztlAeMEXuLFrurx2tOL9RenTTSPbSd6P8p-GL-PrjmYQTxKYhspaEZcjWaN8uwKIu4/pub?gid=1177329004&single=true&output=csv';

// ====================================================================
// FUNÇÕES DE PROCESSAMENTO DO CSV
// ====================================================================

function parseCSV(csvText) {
  const lines = csvText.trim().split('\n');
  const headers = lines.shift().split(',');
  const cleanHeaders = headers.map(h => h.trim().replace(/"/g, '').replace(/\r/g, ''));
  
  const data = lines.map(line => {
    const regex = /(?:"[^"]*"|[^,]+)/g;
    let values = [];
    let match;
    while (match = regex.exec(line)) {
        values.push(match[0]);
    }
    if (line.indexOf('"') === -1) {
        values = line.split(',');
    }
    
    const obj = {};
    cleanHeaders.forEach((header, index) => {
      const value = values[index] ? values[index].trim().replace(/"/g, '').replace(/\r/g, '') : '';
      obj[header] = value;
    });
    return obj;
  });
  
  return data;
}

function processarDadosDaPlanilha(dadosPlanilha) {
  let chamadosNaoConcluidos = 0;
  let chamadosConcluidos = 0;
  let somaTMR = 0;
  let contagemTMR = 0;
  const contagemCategorias = {};
  const contagemTecnicos = {};
  // const dadosTabela = []; // Removido
  const contagemStatusDetalhada = {
    'Aberto': 0, 'Pendente': 0, 'Em Andamento': 0, 'Fechado': 0, 'Resolvido': 0
  };
  const contagemSatisfacao = {};

  const contagemCruzada = {
      concluidos: { 'Bom': 0, 'Médio': 0, 'Regular': 0, 'Péssimo': 0, 'Ruim': 0 },
      naoConcluidos: { 'Bom': 0, 'Médio': 0, 'Regular': 0, 'Péssimo': 0, 'Ruim': 0 }
  };

  const statusNaoConcluidos = ['Aberto', 'Pendente', 'Em Andamento'];
  const statusConcluidos = ['Fechado', 'Resolvido'];

  dadosPlanilha.forEach((row, index) => {
    const status = row.Status; 
    
    if (statusNaoConcluidos.includes(status)) {
      chamadosNaoConcluidos++;
    } else if (statusConcluidos.includes(status)) {
      chamadosConcluidos++;
    }

    if (contagemStatusDetalhada.hasOwnProperty(status)) {
        contagemStatusDetalhada[status]++;
    }

    const tempo = parseFloat(row['TMA (minutos)']);
    if (statusConcluidos.includes(status) && !isNaN(tempo)) {
      somaTMR += tempo;
      contagemTMR++;
    }

    const categoria = row.Motivo;
    if (categoria) {
      contagemCategorias[categoria] = (contagemCategorias[categoria] || 0) + 1;
    }

    const tecnico = row['Agente Responsável'];
    if (tecnico) {
      contagemTecnicos[tecnico] = (contagemTecnicos[tecnico] || 0) + 1;
    }

    const satisfacao = row['Satisfação do Cliente'];
    if (satisfacao && satisfacao !== '' && satisfacao !== '-') {
        contagemSatisfacao[satisfacao] = (contagemSatisfacao[satisfacao] || 0) + 1;
        
        if (contagemCruzada.concluidos.hasOwnProperty(satisfacao)) {
            if (statusConcluidos.includes(status)) {
                contagemCruzada.concluidos[satisfacao]++;
            } else if (statusNaoConcluidos.includes(status)) {
                contagemCruzada.naoConcluidos[satisfacao]++;
            }
        }
    }
  });

  // **** LÓGICA DE ORDENAÇÃO DE SATISFAÇÃO ****
  const ordemSatisfacao = ['Regular', 'Médio', 'Bom', 'Péssimo', 'Ruim'];
  const labelsSatisfacaoOrdenados = [];
  const valoresSatisfacaoOrdenados = [];
  ordemSatisfacao.forEach(label => {
      if (contagemSatisfacao[label]) {
          labelsSatisfacaoOrdenados.push(label);
          valoresSatisfacaoOrdenados.push(contagemSatisfacao[label]);
      }
  });


  // **** LÓGICA DE ORDENAÇÃO (getTopN) ALTERADA ****
  const getTopN = (obj, n) => {
      // 1. Converte o objeto para um array de arrays: [ [label, value], ... ]
      const entries = Object.entries(obj); 

      // 2. Aplica a nova ordenação de múltiplos níveis
      entries.sort((entryA, entryB) => {
          // entryA = ["Ana", 2]
          // entryB = ["Vinicius", 2]
          const [labelA, valueA] = entryA;
          const [labelB, valueB] = entryB;

          // 1º Nível: Ordena por valor (número de chamados), decrescente
          if (valueA !== valueB) {
              return valueB - valueA; // O maior valor vem primeiro
          }

          // 2º Nível (se houver empate): Ordena por nome (label), ascendente
          return labelA.localeCompare(labelB); // Ordem alfabética (A-Z)
      });

      // 3. Pega os N primeiros e formata o objeto de retorno
      return entries
          .slice(0, n)
          .reduce((acc, [label, valor]) => {
              acc.labels.push(label);
              acc.valores.push(valor);
              return acc;
          }, { labels: [], valores: [] });
  };
  // **** FIM DA ALTERAÇÃO ****


  const tmrEmMinutos = (contagemTMR > 0) ? (somaTMR / contagemTMR) : 0;

  const dadosFinais = {
    chamados: {
      naoConcluidos: chamadosNaoConcluidos,
      concluidos: chamadosConcluidos,
      detalhes: contagemStatusDetalhada
    },
    tmr: {
      horas: (tmrEmMinutos / 60).toFixed(2), 
      minutos: tmrEmMinutos.toFixed(2)       
    },
    satisfacao: {
        labels: labelsSatisfacaoOrdenados, 
        valores: valoresSatisfacaoOrdenados
    },
    categorias: getTopN(contagemCategorias, 5), // Esta função agora ordena alfabeticamente
    tecnicos: getTopN(contagemTecnicos, 10), // Esta função agora ordena alfabeticamente
    tabelaCruzada: contagemCruzada 
  };
  
  return dadosFinais;
}


// ====================================================================
// FUNÇÕES PARA CONSTRUIR O DASHBOARD
// ====================================================================

function preencherCards(dadosChamados, dadosTMR) {
  document.getElementById('chamados-nao-concluidos').innerText = dadosChamados.naoConcluidos;
  document.getElementById('chamados-concluidos').innerText = dadosChamados.concluidos;
  
  document.getElementById('tmr-valor-minutos').innerText = 
    dadosTMR.minutos.replace('.', ',');
    
  document.getElementById('tmr-valor-horas').innerText = 
    dadosTMR.horas.replace('.', ',');
}

// **** FUNÇÃO 'preencherTabela' SUBSTITUÍDA ****
function preencherTabelaCruzada(dadosTabela) {
  // Popula a linha "Bom"
  document.getElementById('cell-concluido-bom').innerText = dadosTabela.concluidos['Bom'];
  document.getElementById('cell-nao-concluido-bom').innerText = dadosTabela.naoConcluidos['Bom'];
  
  // Popula a linha "Médio"
  document.getElementById('cell-concluido-medio').innerText = dadosTabela.concluidos['Médio'];
  document.getElementById('cell-nao-concluido-medio').innerText = dadosTabela.naoConcluidos['Médio'];
  
  // Popula a linha "Regular"
  document.getElementById('cell-concluido-regular').innerText = dadosTabela.concluidos['Regular'];
  document.getElementById('cell-nao-concluido-regular').innerText = dadosTabela.naoConcluidos['Regular'];
}
// **** FIM DA SUBSTITUIÇÃO ****

function criarGraficoSatisfacao(dadosSatisfacao) {
    const ctxSatisfacao = document.getElementById('satisfacaoChart').getContext('2d');
    const coresMap = { 
        'Bom': '#6f76f4ff', 'Médio': '#46b1bfff', 'Regular': '#4765a5ff', 
    };
    const coresOrdenadas = dadosSatisfacao.labels.map(label => coresMap[label] || '#cccccc');

    new Chart(ctxSatisfacao, {
        type: 'doughnut', 
        data: {
            labels: dadosSatisfacao.labels, 
            datasets: [{
                data: dadosSatisfacao.valores, 
                backgroundColor: coresOrdenadas, 
                hoverOffset: 4,
                borderWidth: 2 
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    position: 'bottom', 
                    labels: { 
                        boxWidth: 12, 
                        font: { size: 10 },
                        generateLabels: (chart) => {
                            const data = chart.data;
                            if (data.labels.length && data.datasets.length) {
                                const dataset = data.datasets[0];
                                const total = dataset.data.reduce((a, b) => a + b, 0);
                                
                                return data.labels.map((label, i) => {
                                    const value = dataset.data[i];
                                    const percentage = (value / total) * 100;
                                    const text = `${label}: ${value} (${percentage.toFixed(1)}%)`;
                                    
                                    return {
                                        text: text,
                                        fillStyle: dataset.backgroundColor[i],
                                        strokeStyle: dataset.backgroundColor[i],
                                        lineWidth: 1,
                                        hidden: false,
                                        index: i
                                    };
                                });
                            }
                            return [];
                        }
                    }
                },
                datalabels: {
                    display: false, 
                }
            }
        },
        plugins: [ChartDataLabels]
    });
}


function criarGraficoCategorias(dadosCategorias) {
  const ctxCategoria = document.getElementById('categoriaChart').getContext('2d');
  
  // **** LÓGICA RESPONSIVA REMOVIDA ****
  // Posição agora é fixa em 'bottom'
  const legendPosition = 'bottom';
  // **** FIM DA ALTERAÇÃO ****

  new Chart(ctxCategoria, {
    type: 'pie',
    data: {
      labels: dadosCategorias.labels,
      datasets: [{
        data: dadosCategorias.valores,
        backgroundColor: ['#36a2eb', '#6f76f4ff', '#4bc0c0', '#4765a5ff', '#05204bff'],
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: legendPosition, // Agora sempre usará 'bottom'
          labels: {
              boxWidth: 12,
              font: { size: 10 },
              generateLabels: (chart) => {
                  const data = chart.data;
                  if (data.labels.length && data.datasets.length) {
                      const dataset = data.datasets[0];
                      const total = dataset.data.reduce((a, b) => a + b, 0);
                      
                      return data.labels.map((label, i) => {
                          const value = dataset.data[i];
                          const percentage = (value / total) * 100;
                          
                          // **** LÓGICA RESPONSIVA REMOVIDA ****
                          // Agora sempre mostra o texto completo
                          const text = `${label}: ${value} (${percentage.toFixed(1)}%)`;
                          
                          return {
                              text: text,
                              fillStyle: dataset.backgroundColor[i],
                              strokeStyle: dataset.backgroundColor[i],
                              lineWidth: 1,
                              hidden: false,
                              index: i
                          };
                      });
                  }
                  return [];
              }
          }
        },
        datalabels: {
          display: false, // Rótulos internos sempre desligados
        }
      }
    },
    plugins: [ChartDataLabels] 
  });
}

function criarGraficoTecnicos(dadosTecnicos) {
  const ctxTecnico = document.getElementById('tecnicoChart').getContext('2d');
  new Chart(ctxTecnico, {
    type: 'bar', 
    data: {
      labels: dadosTecnicos.labels,
      datasets: [{
        label: 'Chamados',
        data: dadosTecnicos.valores,
        backgroundColor: '#16508aff',
        borderRadius: 5
      }]
    },
    options: {
      indexAxis: 'y', // Mantém horizontal
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        }
      },
      scales: {
        x: { beginAtZero: true },
        y: { }
      }
    }
  });
}

// ====================================================================
// FUNÇÃO PARA GERAR INSIGHTS (COM DADOS REAIS)
// ====================================================================

function gerarInsights(dados) {
  
  const totalChamados = dados.chamados.naoConcluidos + dados.chamados.concluidos;
  const percConcluidos = (totalChamados > 0) ? ((dados.chamados.concluidos / totalChamados) * 100).toFixed(2) : "0";
  const percFormatado = percConcluidos.toString().replace('.', ',');
  const detalhes = dados.chamados.detalhes;
  const insightElement = document.getElementById('insight-chamados');
  
  insightElement.style.fontStyle = "normal"; 
  insightElement.style.lineHeight = "1.4"; 

  insightElement.innerHTML = 
    `Um total de <strong>${totalChamados}</strong> chamados foram gerenciados, com <strong>${percFormatado}%</strong> já concluídos.
     <br><br>
     <strong style="font-weight: 600;">Detalhes do Status:</strong><br>
     Aberto: ${detalhes['Aberto']} | Pendente: ${detalhes['Pendente']} | Em Andamento: ${detalhes['Em Andamento']}
     <br>
     Fechado: ${detalhes['Fechado']} | Resolvido: ${detalhes['Resolvido']}`;
  
  
  // **** INSIGHT DA TABELA ALTERADO (NOVA LÓGICA) ****
  
  // Função auxiliar para encontrar a chave (label) com o maior valor (count) em um objeto
  const findPredominant = (obj) => {
      let predominantLabel = 'N/A'; // Valor padrão caso não haja dados
      let maxCount = 0; // Começa em 0

      // Itera sobre [label, count] (ex: ['Bom', 10], ['Médio', 5])
      for (const [label, count] of Object.entries(obj)) {
          if (count > maxCount) {
              maxCount = count;
              predominantLabel = label;
          }
      }
      return predominantLabel;
  };

  // Encontra os predominantes
  const predominanteConcluidos = findPredominant(dados.tabelaCruzada.concluidos);
  const predominanteNaoConcluidos = findPredominant(dados.tabelaCruzada.naoConcluidos);

  // Seleciona o elemento do insight
  const insightTabelaElement = document.getElementById('insight-tabela');
  // Remove o itálico para melhor legibilidade
  insightTabelaElement.style.fontStyle = "normal"; 
  
  // Define o novo texto com as variáveis
  insightTabelaElement.innerHTML = 
    `Cruzamento entre o status e a avaliação dos clientes, sendo <strong>${predominanteConcluidos}</strong> predominante nos chamados concluídos e <strong>${predominanteNaoConcluidos}</strong> nos chamados ainda não concluídos.`;
  // **** FIM DA ALTERAÇÃO ****
  

  document.getElementById('insight-tmr').innerText = 
    `Média calculada com base em ${dados.chamados.concluidos} chamados concluídos.`;


  // Insight Card 3: Categorias
  if (dados.categorias.valores.length > 0) {
    let labelMaxCat = dados.categorias.labels[0];
    document.getElementById('insight-categoria').innerText =
      `Principais motivos dos chamados, sendo "${labelMaxCat}" o mais recorrente.`;
  } else {
    document.getElementById('insight-categoria').innerText = "Sem dados de categoria.";
  }

  // Insight Card 4: Técnicos
  if (dados.tecnicos.valores.length > 0) {
    const maxValorTec = dados.tecnicos.valores[0];
    const labelMaxTec = dados.tecnicos.labels[0];
    const nEmpatados = dados.tecnicos.valores.filter(valor => valor === maxValorTec).length;

    if (nEmpatados > 1) {
      document.getElementById('insight-tecnico').innerText =
        `${nEmpatados} agentes empatados com ${maxValorTec} atendimentos.`;
    } else {
      document.getElementById('insight-tecnico').innerText =
        `O agente com mais atendimentos é "${labelMaxTec}", com ${maxValorTec}.`;
    }
    
  } else {
     document.getElementById('insight-tecnico').innerText = "Sem dados de técnicos.";
  }

  // Insight Card 1: Satisfação
  const totalSatisfacao = dados.satisfacao.valores.reduce((a, b) => a + b, 0);
  document.getElementById('insight-satisfacao').innerText =
    `Satisfação baseada em ${totalSatisfacao} avaliações de clientes.`;
}

// ====================================================================
// INICIA O DASHBOARD QUANDO A PÁGINA CARREGA
// ====================================================================

document.addEventListener("DOMContentLoaded", async () => {
  try {
    const resposta = await fetch(CSV_URL);
    if (!resposta.ok) {
      throw new Error(`Erro ao baixar o CSV: ${resposta.statusText}`);
    }
    
    const csvText = await resposta.text();
    const dadosParseados = parseCSV(csvText);
    const dadosProcessados = processarDadosDaPlanilha(dadosParseados); 
    
    preencherCards(dadosProcessados.chamados, dadosProcessados.tmr); 
    // **** CHAMADA DE FUNÇÃO ALTERADA ****
    preencherTabelaCruzada(dadosProcessados.tabelaCruzada);
    // **** FIM DA ALTERAÇÃO ****
    criarGraficoSatisfacao(dadosProcessados.satisfacao);
    criarGraficoCategorias(dadosProcessados.categorias);
    criarGraficoTecnicos(dadosProcessados.tecnicos);
    gerarInsights(dadosProcessados); 

  } catch (erro) {
    console.error('Falha ao carregar dados do dashboard:', erro);
    document.querySelectorAll('.insight, .loading-text').forEach(el => {
      el.innerText = 'Erro ao carregar dados. Verifique a URL do CSV e os nomes das colunas.';
      el.style.color = 'red';
    });
  }
});