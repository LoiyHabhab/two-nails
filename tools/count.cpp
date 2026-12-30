// Count every correct, fully cancelled winding of each length, by meeting in the middle.
// g++ -O2 -o count tools/count.cpp ; ./count "a|b" ab maxLen dumpDir
#include <bits/stdc++.h>
using namespace std; typedef unsigned long long u64; typedef unsigned char u8;
int N; vector<int> F,St; // falling / standing masks (nails gone)
static inline u64 mix(u64 x){x^=x>>33;x*=0xff51afd7ed558ccdULL;x^=x>>33;x*=0xc4ceb9fe1a85ec53ULL;return x^(x>>33);}
u64 h(const u8*w,int n,int gone){u8 s[32];int k=0;for(int i=0;i<n;i++){int c=w[i];if(gone>>(c>>1)&1)continue;if(k&&s[k-1]==(c^1))k--;else s[k++]=c;}u64 r=1469598103934665603ULL+k;for(int i=0;i<k;i++)r=mix(r*31+s[i]+1);return r;}
struct E{u64 f;array<u64,6> s;array<u8,8> w;};
vector<E> gen(int n){vector<E> o;u8 w[16];function<void(int)>go=[&](int k){if(k==n){E e;e.f=7;for(int g:F)e.f=mix(e.f*1000003+h(w,n,g));e.s.fill(0);for(size_t i=0;i<St.size();i++)e.s[i]=h(w,n,St[i]);e.w.fill(255);copy(w,w+n,e.w.begin());o.push_back(e);return;}for(int c=0;c<2*N;c++){if(k&&w[k-1]==(c^1))continue;w[k]=c;go(k+1);}};go(0);sort(o.begin(),o.end(),[](const E&a,const E&b){return a.f<b.f;});return o;}
int main(int c,char**v){string rule=v[1],ids=v[2];int mx=atoi(v[3]);long cap=atol(v[5]);N=ids.size();vector<int> all;{stringstream ss(rule);string g;while(getline(ss,g,'|')){int m=0;for(char x:g)m|=1<<(x-'a');F.push_back(m);}}
 auto fall=[&](int m){for(int g:F)if((m&g)==g)return true;return false;};for(int m=0;m<1<<N;m++)if(!fall(m)){bool top=true;for(int i=0;i<N;i++)if(!(m>>i&1)&&!fall(m|1<<i))top=false;if(top)St.push_back(m);}
 if(St.size()>6){puts("too many");return 1;}
 map<int,vector<E>> G;cout<<rule;FILE*f=fopen(v[4],"w");for(int n=1;n<=mx;n++){int p=(n+1)/2,q=n/2;for(int k:{p,q})if(!G.count(k))G[k]=gen(k);auto&A=G[p];auto&B=G[q];long cnt=0,wrote=0;size_t i=0,j=0;while(i<A.size()&&j<B.size()){if(A[i].f<B[j].f)i++;else if(B[j].f<A[i].f)j++;else{size_t a=i,b=j;while(a<A.size()&&A[a].f==A[i].f)a++;while(b<B.size()&&B[b].f==B[j].f)b++;for(size_t x=i;x<a;x++)for(size_t y=j;y<b;y++){if(q&&A[x].w[p-1]==B[y].w[q-1])continue;bool ok=true;for(size_t s=0;s<St.size();s++)if(A[x].s[s]==B[y].s[s]){ok=false;break;}if(!ok)continue;cnt++;if(wrote<cap){string o;for(int k=0;k<p;k++)o+=(A[x].w[k]&1?'A':'a')+(A[x].w[k]>>1);for(int k=q-1;k>=0;k--)o+=((B[y].w[k]&1)?'a':'A')+(B[y].w[k]>>1);fprintf(f,"%s\n",o.c_str());wrote++;}}i=a;j=b;}}cout<<' '<<n<<':'<<cnt<<flush;}cout<<endl;fclose(f);}
