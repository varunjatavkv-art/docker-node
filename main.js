import express from "express";
const app = express();

const PORT = process.env.PORT || 8000;

app.get("/", (req, res) => {
  return res.json({ message: "Hey I am nodejs in container v2" });
});

app.listen(PORT, () => {
  console.log(`server is up and running on port: ${PORT}`);
});
