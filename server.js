require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const serviceAccount = {
  type: "service_account",
  project_id: process.env.FIREBASE_PROJECT_ID,
  private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
  client_email: process.env.FIREBASE_CLIENT_EMAIL,
};

initializeApp({
  credential: cert(serviceAccount),
});

const db = getFirestore();
const produtosRef = db.collection("produtos");

// ==================== ROTAS ====================

// Rota inicial
app.get("/", (req, res) => {
  res.json({
    mensagem: "API de Gerenciamento de Produtos",
    versao: "1.0.0",
    rotas: {
      "GET /produtos": "Listar todos os produtos",
      "GET /produtos/:id": "Buscar produto por ID",
      "POST /produtos": "Criar novo produto",
      "PUT /produtos/:id": "Atualizar produto completo",
      "PATCH /produtos/:id/preco": "Atualizar apenas preço",
      "PATCH /produtos/:id/disponibilidade": "Atualizar disponibilidade",
      "DELETE /produtos/:id": "Excluir produto",
    },
  });
});

// CREATE - Criar novo produto
app.post("/produtos", async (req, res) => {
  try {
    const { nome, categoria, preco, disponivel } = req.body;

    if (!nome || !categoria || preco === undefined) {
      return res.status(400).json({
        erro: "Campos obrigatórios: nome, categoria, preco",
      });
    }

    if (typeof preco !== "number" || preco < 0) {
      return res.status(400).json({
        erro: "Preço deve ser um número positivo",
      });
    }

    const produto = {
      nome,
      categoria,
      preco,
      disponivel: disponivel !== undefined ? disponivel : true,
      criadoEm: new Date(),
      atualizadoEm: new Date(),
    };

    const docRef = await produtosRef.add(produto);

    res.status(201).json({
      mensagem: "Produto criado com sucesso!",
      id: docRef.id,
      produto: { id: docRef.id, ...produto },
    });
  } catch (error) {
    console.error("Erro ao criar produto:", error);
    res.status(500).json({
      erro: "Erro ao criar produto",
      detalhes: error.message,
    });
  }
});

// READ - Listar todos os produtos
app.get("/produtos", async (req, res) => {
  try {
    const { categoria, disponivel, ordenar } = req.query;

    let query = produtosRef;

    if (categoria) {
      query = query.where("categoria", "==", categoria);
    }

    if (disponivel !== undefined) {
      const disponivelBool = disponivel === "true";
      query = query.where("disponivel", "==", disponivelBool);
    }

    const campoOrdem = ordenar || "nome";
    query = query.orderBy(campoOrdem);

    const snapshot = await query.get();

    if (snapshot.empty) {
      return res.json({
        mensagem: "Nenhum produto encontrado",
        total: 0,
        produtos: [],
      });
    }

    const produtos = [];
    snapshot.forEach((doc) => {
      produtos.push({
        id: doc.id,
        ...doc.data(),
      });
    });

    res.json({
      total: produtos.length,
      produtos,
    });
  } catch (error) {
    console.error("Erro ao listar produtos:", error);
    res.status(500).json({
      erro: "Erro ao listar produtos",
      detalhes: error.message,
    });
  }
});

// READ - Buscar produto por ID
app.get("/produtos/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await produtosRef.doc(id).get();

    if (!doc.exists) {
      return res.status(404).json({
        erro: "Produto não encontrado",
      });
    }

    res.json({
      id: doc.id,
      ...doc.data(),
    });
  } catch (error) {
    console.error("Erro ao buscar produto:", error);
    res.status(500).json({
      erro: "Erro ao buscar produto",
      detalhes: error.message,
    });
  }
});

// UPDATE - Atualizar produto completo
app.put("/produtos/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { nome, categoria, preco, disponivel } = req.body;

    const doc = await produtosRef.doc(id).get();
    if (!doc.exists) {
      return res.status(404).json({
        erro: "Produto não encontrado",
      });
    }

    if (!nome || !categoria || preco === undefined) {
      return res.status(400).json({
        erro: "Campos obrigatórios: nome, categoria, preco",
      });
    }

    if (typeof preco !== "number" || preco < 0) {
      return res.status(400).json({
        erro: "Preço deve ser um número positivo",
      });
    }

    const produtoAtualizado = {
      nome,
      categoria,
      preco,
      disponivel: disponivel !== undefined ? disponivel : true,
      atualizadoEm: new Date(),
    };

    await produtosRef.doc(id).update(produtoAtualizado);

    res.json({
      mensagem: "Produto atualizado com sucesso!",
      produto: { id, ...produtoAtualizado },
    });
  } catch (error) {
    console.error("Erro ao atualizar produto:", error);
    res.status(500).json({
      erro: "Erro ao atualizar produto",
      detalhes: error.message,
    });
  }
});

// PATCH - Atualizar apenas o preço
app.patch("/produtos/:id/preco", async (req, res) => {
  try {
    const { id } = req.params;
    const { preco } = req.body;

    const doc = await produtosRef.doc(id).get();
    if (!doc.exists) {
      return res.status(404).json({
        erro: "Produto não encontrado",
      });
    }

    if (preco === undefined || typeof preco !== "number" || preco < 0) {
      return res.status(400).json({
        erro: "Preço deve ser um número positivo",
      });
    }

    await produtosRef.doc(id).update({
      preco,
      atualizadoEm: new Date(),
    });

    res.json({
      mensagem: "Preço atualizado com sucesso!",
      id,
      preco,
    });
  } catch (error) {
    console.error("Erro ao atualizar preço:", error);
    res.status(500).json({
      erro: "Erro ao atualizar preço",
      detalhes: error.message,
    });
  }
});

// PATCH - Atualizar disponibilidade
app.patch("/produtos/:id/disponibilidade", async (req, res) => {
  try {
    const { id } = req.params;
    const { disponivel } = req.body;

    const doc = await produtosRef.doc(id).get();
    if (!doc.exists) {
      return res.status(404).json({
        erro: "Produto não encontrado",
      });
    }

    if (disponivel === undefined || typeof disponivel !== "boolean") {
      return res.status(400).json({
        erro: "Campo disponivel deve ser true ou false",
      });
    }

    await produtosRef.doc(id).update({
      disponivel,
      atualizadoEm: new Date(),
    });

    res.json({
      mensagem: "Disponibilidade atualizada com sucesso!",
      id,
      disponivel,
    });
  } catch (error) {
    console.error("Erro ao atualizar disponibilidade:", error);
    res.status(500).json({
      erro: "Erro ao atualizar disponibilidade",
      detalhes: error.message,
    });
  }
});

// DELETE - Excluir produto
app.delete("/produtos/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const doc = await produtosRef.doc(id).get();
    if (!doc.exists) {
      return res.status(404).json({
        erro: "Produto não encontrado",
      });
    }

    const produtoExcluido = doc.data();
    await produtosRef.doc(id).delete();

    res.json({
      mensagem: "Produto excluído com sucesso!",
      produto: { id, ...produtoExcluido },
    });
  } catch (error) {
    console.error("Erro ao excluir produto:", error);
    res.status(500).json({
      erro: "Erro ao excluir produto",
      detalhes: error.message,
    });
  }
});

// Rota 404
app.use((req, res) => {
  res.status(404).json({
    erro: "Rota não encontrada",
  });
});

app.listen(PORT, () => {
  console.log("╔════════════════════════════════════════╗");
  console.log(`║    Servidor rodando na porta ${PORT}   ║`);
  console.log("╚════════════════════════════════════════╝");
  console.log(`\nAcesse: http://localhost:${PORT}`);
  console.log("Documentação: http://localhost:${PORT}\n");
});
