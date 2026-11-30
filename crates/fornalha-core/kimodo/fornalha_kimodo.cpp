/*
 * SPDX-FileCopyrightText: Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
 * SPDX-License-Identifier: Apache-2.0
 *
 * Modificado pela Fornalha 3D (30/11/2026): é o src/cpp/BindingsPython.cpp do Kimodo MotionCorrection
 * (github.com/nv-tlabs/kimodo, pasta MotionCorrection) com a mesma montagem de contatos e pinos, mas
 * exposto como função C (sem pybind11 e sem Python) para o núcleo em Rust chamar direto.
 */

#include "AnimProcessing/Utility.h"

#include <cmath>
#include <cstring>
#include <exception>
#include <string>
#include <vector>

namespace
{
    float limpo(float x) noexcept
    {
        if (std::isnan(x) || std::isinf(x)) return 0.0f;
        return x;
    }

    void escrever_erro(char* erro, int tamanho, const std::string& texto)
    {
        if (!erro || tamanho <= 0) return;
        std::size_t n = texto.size() < std::size_t(tamanho - 1) ? texto.size() : std::size_t(tamanho - 1);
        std::memcpy(erro, texto.data(), n);
        erro[n] = 0;
    }
}

extern "C" {

// A altura do chão onde a captura pisa (o descanso do personagem pode estar mais alto ou mais baixo que o
// chão da captura: travar a ponta na altura do descanso girava o pé inteiro).
static float altura_ou(const float* alturas, int i, float padrao)
{
    if (alturas == nullptr || std::isnan(alturas[i])) return padrao;
    return alturas[i];
}

/*
 * Corrige o movimento no lugar (raiz e rot). Formatos, por quadro f e junta j:
 *   raiz[3*f + k]            translação da junta 0 (Y para cima, metros)
 *   rot[4*(J*f + j) + k]     rotação local em w, x, y, z
 *   contatos[4*f + k]        pé esquerdo (tornozelo, ponta), pé direito (tornozelo, ponta), 0 a 1
 *   mascara_*[f]             1 = prende aquela ponta na pose alvo naquele quadro
 *   pais[j]                  pai de cada junta (-1 na raiz); a junta 0 é a raiz
 *   ref_t[3*j], ref_r[4*j]   pose de descanso local (translação; rotação em x, y, z, w)
 *   alturas[4]               altura do chão para o tornozelo e a ponta (direito, esquerdo, ponta direita,
 *                            ponta esquerda) onde a captura pisa; NaN = a altura do descanso
 * Devolve 0 quando deu certo; senão escreve o motivo em `erro`.
 */
int fornalha_kimodo_corrigir(
    int n_quadros,
    int n_juntas,
    float* raiz,
    float* rot,
    const float* raiz_alvo,
    const float* rot_alvo,
    const float* mascara_mao_e,
    const float* mascara_mao_d,
    const float* mascara_pe_e,
    const float* mascara_pe_d,
    const float* mascara_raiz,
    const float* contatos,
    const int* pais,
    const float* ref_t,
    const float* ref_r,
    int mao_e,
    int mao_d,
    int pe_e,
    int pe_d,
    float limiar_contato,
    float margem_raiz,
    const float* alturas,
    char* erro,
    int tamanho_erro)
{
    try
    {
        if (n_quadros < 2 || n_juntas < 1)
        {
            escrever_erro(erro, tamanho_erro, "movimento vazio");
            return 1;
        }
        const int idx[4] = {mao_e, mao_d, pe_e, pe_d};
        for (int i : idx)
        {
            if (i < 0 || i >= n_juntas)
            {
                escrever_erro(erro, tamanho_erro, "índice de mão ou pé fora do esqueleto");
                return 2;
            }
        }
        if (pais[0] != -1)
        {
            escrever_erro(erro, tamanho_erro, "a junta 0 precisa ser a raiz");
            return 3;
        }
        const std::size_t N = std::size_t(n_quadros);
        const std::size_t J = std::size_t(n_juntas);

        std::vector<int> pais_vec(J);
        std::vector<Math::Transform> descanso(J);
        for (std::size_t j = 0; j < J; ++j)
        {
            pais_vec[j] = pais[j];
            if (pais_vec[j] >= int(J) || (j > 0 && pais_vec[j] < 0))
            {
                escrever_erro(erro, tamanho_erro, "pai fora do esqueleto");
                return 4;
            }
            descanso[j].SetTranslation(Math::Vector(ref_t[3 * j + 0], ref_t[3 * j + 1], ref_t[3 * j + 2]));
            descanso[j].SetRotation(Math::Quaternion(ref_r[4 * j + 0], ref_r[4 * j + 1], ref_r[4 * j + 2], ref_r[4 * j + 3]));
        }

        // pinos das pontas (mão e pé presos na pose alvo nos quadros marcados)
        std::vector<Animation::ContactInfo> pinos(4);
        pinos[0].jointIndex = mao_e;
        pinos[0].hintOffset = Math::Vector(0.0f, 0.0f, -0.1f);
        pinos[1].jointIndex = mao_d;
        pinos[1].hintOffset = Math::Vector(0.0f, 0.0f, -0.1f);
        pinos[2].jointIndex = pe_e;
        pinos[2].hintOffset = Math::Vector(0.0f, 0.0f, 0.1f);
        pinos[3].jointIndex = pe_d;
        pinos[3].hintOffset = Math::Vector(0.0f, 0.0f, 0.1f);
        for (std::size_t i = 0; i < N; ++i)
        {
            pinos[0].contactMask.push_back(mascara_mao_e[i]);
            pinos[1].contactMask.push_back(mascara_mao_d[i]);
            pinos[2].contactMask.push_back(mascara_pe_e[i]);
            pinos[3].contactMask.push_back(mascara_pe_d[i]);
        }

        // contato dos pés com o chão (trava o pé no meio de cada intervalo)
        std::vector<Animation::ContactInfo> contato(2);
        auto pe = Animation::JointLocalToGlobal(pais_vec, pe_d, descanso).GetTranslation();
        contato[0].jointIndex = pe_d;
        contato[0].hintOffset = Math::Vector(0.0f, 0.0f, 0.1f);
        contato[0].minHeight = altura_ou(alturas, 0, pe.GetY());
        pe = Animation::JointLocalToGlobal(pais_vec, pe_e, descanso).GetTranslation();
        contato[1].jointIndex = pe_e;
        contato[1].hintOffset = Math::Vector(0.0f, 0.0f, 0.1f);
        contato[1].minHeight = altura_ou(alturas, 1, pe.GetY());
        auto& c_d = contato[0].contactMask;
        auto& c_e = contato[1].contactMask;
        c_d.resize(N);
        c_e.resize(N);
        for (std::size_t i = 0; i < N; ++i)
        {
            c_d[i] = mascara_pe_d[i] ? 0.0f : contatos[4 * i + 2];
            c_e[i] = mascara_pe_e[i] ? 0.0f : contatos[4 * i + 0];
            // a ponta no chão também prende o tornozelo
            c_d[i] = std::fmin((mascara_pe_d[i] ? 0.0f : contatos[4 * i + 3]) + c_d[i], 1.0f);
            c_e[i] = std::fmin((mascara_pe_e[i] ? 0.0f : contatos[4 * i + 1]) + c_e[i], 1.0f);
        }
        int ponta_e = -1, ponta_d = -1;
        for (std::size_t j = 0; j < J; ++j)
        {
            if (pais_vec[j] == pe_e) ponta_e = int(j);
            if (pais_vec[j] == pe_d) ponta_d = int(j);
        }
        if (ponta_e != -1 && ponta_d != -1)
        {
            auto ponta = Animation::JointLocalToGlobal(pais_vec, ponta_d, descanso).GetTranslation();
            contato.resize(4);
            contato[2].jointIndex = ponta_d;
            contato[2].contactType = Animation::kOneBone;
            contato[2].minHeight = altura_ou(alturas, 2, ponta.GetY());
            contato[3].jointIndex = ponta_e;
            contato[3].contactType = Animation::kOneBone;
            contato[3].minHeight = altura_ou(alturas, 3, Animation::JointLocalToGlobal(pais_vec, ponta_e, descanso).GetTranslation().GetY());
            contato[2].contactMask.resize(N);
            contato[3].contactMask.resize(N);
            for (std::size_t i = 0; i < N; ++i)
            {
                contato[2].contactMask[i] = mascara_pe_d[i] ? 0.0f : contatos[4 * i + 3];
                contato[3].contactMask[i] = mascara_pe_e[i] ? 0.0f : contatos[4 * i + 1];
            }
        }

        auto montar = [N, J](std::vector<std::vector<Math::Transform>>& poses, const float* r, const float* q)
        {
            for (std::size_t f = 0; f < N; ++f)
            {
                poses[f][0].SetTranslation({limpo(r[3 * f + 0]), limpo(r[3 * f + 1]), limpo(r[3 * f + 2])});
                for (std::size_t j = 0; j < J; ++j)
                {
                    const float* x = q + 4 * (J * f + j);
                    Math::Quaternion qq(limpo(x[1]), limpo(x[2]), limpo(x[3]), limpo(x[0]));
                    qq.Normalize();
                    poses[f][j].SetRotation(qq);
                }
            }
        };
        std::vector<std::vector<Math::Transform>> poses(N, descanso);
        montar(poses, raiz, rot);
        std::vector<std::vector<Math::Transform>> alvo(N, descanso);
        montar(alvo, raiz_alvo, rot_alvo);

        std::vector<float> corpo_todo(N, 0.0f);
        std::vector<float> raiz_mascara(N);
        for (std::size_t f = 0; f < N; ++f) raiz_mascara[f] = mascara_raiz[f];

        Animation::CorrectMotion(poses, alvo, corpo_todo, raiz_mascara, contato, pinos, pais_vec, descanso, limiar_contato,
                                 margem_raiz, false);

        for (std::size_t f = 0; f < N; ++f)
        {
            auto t = poses[f][0].GetTranslation();
            raiz[3 * f + 0] = t.GetX();
            raiz[3 * f + 1] = t.GetY();
            raiz[3 * f + 2] = t.GetZ();
            for (std::size_t j = 0; j < J; ++j)
            {
                auto q = poses[f][j].GetRotation();
                float* x = rot + 4 * (J * f + j);
                x[0] = ((float*)&q)[3];
                x[1] = ((float*)&q)[0];
                x[2] = ((float*)&q)[1];
                x[3] = ((float*)&q)[2];
            }
        }
        return 0;
    }
    catch (const std::exception& e)
    {
        escrever_erro(erro, tamanho_erro, e.what());
        return 10;
    }
    catch (...)
    {
        escrever_erro(erro, tamanho_erro, "erro desconhecido na correção de contato");
        return 11;
    }
}

}
